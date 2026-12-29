import type {Sample} from '../simulation/frame'
import type {Side} from '../simulation/arena'
// From the browser that runs the duel to a driver.
export type HostMessage=
  |{type:'hello'}
  |{type:'joined'}
  |{type:'start',round:number,side:Side,sample:Sample,delay:number}
  |{type:'sample',sample:Sample}
  |{type:'vote',mine:boolean,other:boolean}
  |{type:'leave'}
  |{type:'pong',at:number}
export type DriverMessage=
  |{type:'ready',round:number}
  |{type:'drive',accel:number,turn:number,brake:boolean,pulse?:number[],shown?:number,recover?:boolean}
  |{type:'again'}
  |{type:'ping',at:number}
// What Devs Listened carries between the two browsers.
export type Duel={messages:{driver:DriverMessage,duel:HostMessage}}
