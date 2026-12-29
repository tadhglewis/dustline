import {Ray} from 'three'
import {RecentPoses} from './history'
import {clamp,STEP,type Course} from '../simulation/course'
import {Encounter} from '../simulation/encounter'
import {neutral,type Side} from '../simulation/arena'
import {sample} from '../simulation/frame'
import type {Drive} from '../simulation/buggy'
import type {DriverMessage,HostMessage} from './protocol'

const COUNTDOWN=3
// How long a duel stands still for a driver whose connection dropped.
export const PATIENCE=4000
class Seat {
  drive:Drive=neutral
  shot?:Ray
  shown?:number
  recovery=false
  vote=false
  driveAt=0
  away=0
  constructor(readonly id:string,readonly send:(packet:HostMessage)=>void){}
  reset(){this.drive=neutral;this.shot=this.shown=undefined;this.vote=this.recovery=false}
}
const sides=[0,1] as const
// The authoritative duel. It runs in the browser of whoever hosts the room.
export class Match {
  readonly seats:Seat[]=[]
  world?:Encounter
  private history=new RecentPoses()
  private start=0
  private tick=0
  private held=0
  round=0
  constructor(private course:Course){}
  enter(id:string,round:number,send:(packet:HostMessage)=>void){
    const known=this.seats.find(s=>s.id===id)
    if(known){
      // Their page was loaded again, or they gave up on us for a moment.
      if(!this.world)known.send({type:'joined'})
      else if(round!==this.round)this.introduce(this.seats.indexOf(known) as Side)
      return
    }
    if(this.seats.length===2)return
    this.seats.push(new Seat(id,send))
    if(this.seats.length===2)this.begin()
    else send({type:'joined'})
  }
  leave(id:string){
    const i=this.seats.findIndex(s=>s.id===id)
    if(i<0)return
    this.seats.splice(i,1)
    this.dispose();this.round=0
    for(const other of this.seats){other.reset();other.send({type:'leave'})}
  }
  away(id:string,gone:boolean){
    const seat=this.seats.find(s=>s.id===id)
    if(seat)seat.away=gone?performance.now():0
  }
  dispose(){this.world?.dispose();this.world=undefined;this.held=0}
  private introduce(i:Side){
    this.seats[i].send({type:'start',round:this.round,side:i,sample:sample(this.world!,i,[]),
      delay:Math.max(0,(this.start-performance.now())/1000)})
  }
  private begin(){
    this.dispose()
    this.world=new Encounter(this.course,'private')
    this.tick=0;this.round++
    this.history=new RecentPoses()
    if(!(this.round%2)){
      const [p,r]=this.world.arena!.cars
      const x=p.x,z=p.s,yaw=p.heading
      p.reset(r.x,r.s,0,r.heading);r.reset(x,z,0,yaw)
      this.world.arena!.gateIndex=1
    }
    this.history.record(this.world.arena!)
    this.start=performance.now()+COUNTDOWN*1000
    for(const i of sides){this.seats[i].reset();this.introduce(i)}
  }
  receive(id:string,msg:DriverMessage){
    const g=this.world,seat=this.seats.find(s=>s.id===id)
    if(!g||!seat)return
    if(msg.type==='again'){
      if(g.state==='running'||seat.vote)return
      seat.vote=true
      if(this.seats.every(s=>s.vote))this.begin()
      else for(const i of sides)this.seats[i].send({type:'vote',mine:this.seats[i].vote,other:this.seats[1-i].vote})
      return
    }
    if(msg.type!=='drive'||g.state!=='running')return
    if(!Number.isFinite(msg.accel)||!Number.isFinite(msg.turn)||typeof msg.brake!=='boolean')return
    seat.driveAt=performance.now()
    seat.drive={throttle:clamp(msg.accel,-1,1),steer:clamp(msg.turn,-1,1),brake:msg.brake,digital:true}
    if(performance.now()<this.start)return
    seat.recovery||=msg.recover===true
    if(!seat.shot&&Array.isArray(msg.pulse)&&msg.pulse.length===6&&msg.pulse.every(Number.isFinite)){
      const shot=new Ray(),i=this.seats.indexOf(seat) as Side
      shot.origin.fromArray(msg.pulse);shot.direction.fromArray(msg.pulse,3)
      const p=g.arena!.cars[i]
      if(shot.origin.distanceTo(p.pos)<=15&&Math.abs(shot.direction.length()-1)<.025){
        shot.direction.normalize()
        seat.shot=shot;seat.shown=msg.shown
      }
    }
  }
  advance(now:number){
    const lost=this.seats.find(s=>s.away&&now-s.away>PATIENCE)
    if(lost){this.leave(lost.id);return}
    const game=this.world
    if(!game||game.state!=='running')return
    // Neither driver gains from the other's bad connection.
    if(this.seats.some(s=>s.away)){this.held||=now;return}
    if(this.held){this.start+=now-this.held;this.held=0}
    if(now<this.start)return
    // Only the host advances physics. Bound catch-up after its browser slept.
    const due=Math.floor((now-this.start)/(STEP*1000))
    if(due-this.tick>14)this.start+=(due-this.tick-14)*STEP*1000
    const steps=Math.min(14,due-this.tick)
    for(let n=0;n<steps;n++){
      for(const i of sides){
        const seat=this.seats[i]
        if(now-seat.driveAt>500)seat.drive=neutral
        if(seat.recovery)game.arena!.recover(i)
        if(seat.shot)game.arena!.fire(i,seat.shot,this.history.target(game.arena!,i,seat.shown))
        seat.recovery=false;seat.shot=undefined
      }
      game.step(this.seats[0].drive,this.seats[1].drive)
      this.history.record(game.arena!)
      this.tick++
      const ended=String(game.state)!=='running'
      if(this.tick%4===0||ended){
        for(const i of sides)this.seats[i].send({type:'sample',sample:sample(game,i)})
        game.signals.length=0
      }
      if(ended)break
    }
  }
}
