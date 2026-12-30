import type {Ray} from 'three'
import {clamp,type Course} from '../simulation/course'
import type {Drive} from '../simulation/buggy'
import type {Encounter} from '../simulation/encounter'
import {present,unpackEvents,type Sample} from '../simulation/frame'
import type {Room as Channel,EndReason} from '../multiplayer'
import {Match,PATIENCE} from './match'
import type {DriverMessage,Duel,HostMessage} from './protocol'

const reasons:Partial<Record<EndReason,string>>={
  'not-found':'This invite has expired. Ask for a new link.',
  full:'Both seats in this room are taken.',
  moved:'You opened this duel in another tab.',
  offline:'The room could not be reached. Check your connection and try again.',
}
export const explain=(reason?:EndReason)=>reason&&reasons[reason]||'The room was closed.'

// The room keeps these frames coming while the page is hidden, so that the
// rival can drive on while the host looks at another tab.
function clock(run:()=>void){
  let id=0
  const next=()=>{id=requestAnimationFrame(next);run()}
  next()
  return ()=>cancelAnimationFrame(id)
}
const compact=(packet:HostMessage):HostMessage=>
  JSON.parse(JSON.stringify(packet,(_,x)=>typeof x==='number'?Math.round(x*10000)/10000:x))

// One driver's side of a duel. Whoever hosts the room also runs the Match,
// and drives through the same messages as their rival.
export class Room {
  private match?:Match
  private stop?:()=>void
  private ping:number
  private lostTimer=0
  private sent=0
  private lastInput=''
  private queue:Sample[]=[]
  private time=0
  private closed=false
  private isReady=false
  private seated=false
  private drawn=0
  delay=0
  round=0
  side=0
  latency=0
  onWait=(_left:boolean)=>{}
  // The rival came, went or lost the connection while no duel is on.
  onRival=()=>{}
  onStart=(_sample:Sample)=>{}
  onError=(_why:string)=>{}
  onVote=(_mine:boolean,_other:boolean)=>{}
  constructor(private channel:Channel<Duel>,private course:Course){
    this.ping=window.setInterval(()=>{
      this.send({type:'ping',at:performance.now()})
      // What we send while the host is offline never arrives.
      if(this.isReady&&!this.seated)this.send({type:'ready',round:this.round})
    },2300)
    const mine=()=>channel.me.id
    channel.on('driver',(msg,from)=>this.receive(from.id,msg))
    channel.on('duel',(msg,from)=>{if(from.isHost)this.take(msg)})
    const rival=()=>{if(!this.round&&!this.closed)this.onRival()}
    channel.on('join',rival)
    channel.on('away',p=>{this.match?.away(p.id,true);rival()})
    channel.on('back',p=>{this.match?.away(p.id,false);rival()})
    channel.on('leave',p=>{this.match?.leave(p.id);rival()})
    channel.on('host',()=>this.arrange())
    channel.on('offline',()=>{
      this.match?.away(mine(),true)
      this.lostTimer=window.setTimeout(()=>{this.unhost();this.round=0;this.queue=[];if(this.isReady)this.onWait(true)},PATIENCE)
    })
    channel.on('online',()=>{
      window.clearTimeout(this.lostTimer)
      this.match?.away(mine(),false)
      this.arrange()
    })
    channel.on('end',reason=>{
      if(this.closed)return
      this.close();this.onError(explain(reason))
    })
    this.arrange()
  }
  get link(){return this.channel.link}
  get isHost(){return this.channel.isHost}
  get offline(){return !!window.DevsListened&&!window.DevsListened.room}
  get rival(){return this.channel.others[0]}
  // Takes a seat. The countdown begins when both have one.
  ready(){this.isReady=true;this.arrange()}
  private arrange(){
    if(this.closed)return
    if(!this.channel.isHost)this.unhost()
    else if(!this.match){
      const match=this.match=new Match(this.course)
      this.stop=clock(()=>match.advance(performance.now()))
      this.channel.send('duel',{type:'hello'})
    }
    this.seated=false
    if(this.isReady)this.send({type:'ready',round:this.round})
  }
  private unhost(){
    this.stop?.();this.match?.dispose()
    this.stop=this.match=undefined
  }
  private receive(id:string,msg:DriverMessage){
    const match=this.match
    if(!match||!msg||typeof msg!=='object')return
    const reply=(packet:HostMessage)=>{
      if(id===this.channel.me.id)this.take(packet)
      else this.channel.send('duel',compact(packet),id)
    }
    if(msg.type==='ping')reply({type:'pong',at:msg.at})
    else if(msg.type==='ready')match.enter(id,msg.round,reply)
    else match.receive(id,msg)
  }
  private take(msg:HostMessage){
    if(this.closed)return
    switch(msg.type){
      case 'hello':this.arrange();return
      case 'joined':this.seated=true;this.queue=[];this.round=0;this.onWait(false);return
      case 'start':
        this.seated=true
        this.queue=[msg.sample];this.time=this.sent=this.drawn=0;this.lastInput=''
        this.round=msg.round;this.side=msg.side
        this.delay=performance.now()+msg.delay*1000-this.latency*.5
        this.onStart(msg.sample);return
      case 'sample':
        this.queue.push(msg.sample)
        if(this.queue.length>64)this.queue.shift()
        return
      case 'pong':this.latency=Math.round(performance.now()-msg.at);return
      case 'leave':this.queue=[];this.round=0;this.onWait(true);return
      case 'vote':this.onVote(msg.mine,msg.other);return
    }
  }
  private send(msg:DriverMessage){
    if(this.closed)return
    if(this.match)this.receive(this.channel.me.id,msg)
    else if(!this.offline)this.channel.send('driver',msg,'host')
  }
  close(){
    if(this.closed)return
    this.closed=true;this.queue=[]
    window.clearInterval(this.ping);window.clearTimeout(this.lostTimer)
    this.unhost()
    this.channel.leave()
  }
  again(){this.send({type:'again'})}
  drive(input:Drive,ray?:Ray,recover=false){
    const now=performance.now()
    const {throttle:accel,steer:turn,brake}=input
    const current=accel+','+turn+','+brake
    if(!recover&&!ray&&this.lastInput===current&&now-this.sent<31)return
    this.sent=now;this.lastInput=current
    this.send({type:'drive',accel,turn,brake,recover,shown:ray?this.time:undefined,pulse:ray?[...ray.origin.toArray(),...ray.direction.toArray()]:undefined})
  }
  // Render about one server sample behind the newest pose. The cursor slews
  // back into the queue when packet arrival is uneven. Never predict a point
  // or a hit. Momentary inputs and cues are each consumed exactly once.
  render(g:Encounter,dt:number){
    if(!this.queue.length)return false
    const latest=this.queue[this.queue.length-1]
    const gap=latest.t-this.time
    if(gap>.23)this.time=latest.t-.048
    const speed=latest.state==='running'?clamp(.99+(gap-.054)*3,.86,1.14):1
    this.time=Math.min(latest.t,this.time+dt*speed)
    while(this.queue.length>1&&this.queue[1].t<=this.time+.0001){
      this.queue.shift()
      g.signals.push(...unpackEvents(this.queue[0]))
    }
    present(g,this.queue[0],this.queue[1],this.time)
    const changed=g.elapsed>this.drawn
    this.drawn=g.elapsed
    return changed
  }
}
