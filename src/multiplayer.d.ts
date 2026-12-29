// Types for Devs Listened multiplayer, version 1: https://devslistened.tadhglewis.com/sdk/v1/multiplayer.js
// Copy this file into your game. In plain JavaScript, editors use it after: /// <reference path="./multiplayer.d.ts" />
// The guide: https://devslistened.tadhglewis.com/multiplayer

/**
 * What your game sends. All of it is optional. Give it to `join` or `withFriends`, and everything below is typed.
 *
 * @example
 * type Race = { player: { x: number; y: number }; shared: { lap: number }; messages: { horn: { loud: boolean } } }
 * const room = await DevsListened.join<Race>()
 */
export type Game = {
  /** What players `set` about themselves. */
  player?: object
  /** What the host `share`s with everyone. */
  shared?: object
  /** What the host `place`s, such as enemies. */
  thing?: object
  /** What goes along with each message, by its name. */
  messages?: object
  /** What the host `show`s one player. */
  view?: unknown
  /** What the host `ask`s. */
  question?: object
  /** What players `answer`. */
  answer?: unknown
}
type Part<G extends Game, K extends keyof Game> = K extends keyof G ? NonNullable<G[K]> : any
type Name<T> = keyof T & string

/** Someone in the room, with everything they `set` on top, such as `player.x`. It stays the same object until they leave. */
export type Player<G extends Game = any> = {
  /** Stays the same when they load the page again. */
  readonly id: string
  /** At most 20 characters, and different from everyone else's. Players write it, so show it with `textContent`, never `innerHTML`. */
  readonly name: string
  /** A `screen` is a TV that everyone looks at, and a `controller` is a phone that plays along with it. */
  readonly role: 'player' | 'screen' | 'controller'
  /** Whether this is the player on this device. */
  readonly isMe: boolean
  /** Whether their browser runs the game. */
  readonly isHost: boolean
  /** Lost the connection a moment ago. The seat is kept for two minutes. */
  readonly away: boolean
  /** The same values, but numbers glide from one to the next. Draw other players with these: `player.smooth.x`. */
  readonly smooth: Readonly<Partial<Part<G, 'player'>>>
} & Partial<Part<G, 'player'>>

/** Something that is nobody's own, such as a ball or an enemy, with everything the host `place`d on top. It stays the same object until it's removed. */
export type Thing<G extends Game = any> = {
  /** The name the host gave it. */
  readonly id: string
  /** The same values, but numbers glide from one to the next. Draw with these: `thing.smooth.x`. */
  readonly smooth: Readonly<Partial<Part<G, 'thing'>>>
} & Readonly<Partial<Part<G, 'thing'>>>

/** Who something is for: a player, an id, a list of them, or the `'host'`. */
export type To = 'host' | string | { readonly id: string } | readonly (string | { readonly id: string })[]

/** Why a room is over for you, or why you couldn't join it. */
export type EndReason =
  /** You called `leave()`. */
  | 'left'
  /** There is no room with this code. */
  | 'not-found'
  /** As many players as `maxPlayers` are here already. */
  | 'full'
  /** The host removed you with `kick()`. You can't come back to this room. */
  | 'removed'
  /** The host has gone, and only controllers are left, which can't be the host. */
  | 'host-left'
  /** Everyone was gone, or the server closed the room. */
  | 'ended'
  /** The same player opened the game in another tab. */
  | 'moved'
  /** Someone else has that code already. Only with `create: 'only'`. */
  | 'taken'
  /** The server couldn't be reached: for about 15 seconds while joining, or for two minutes in the middle of a game. */
  | 'offline'
  /** The server didn't accept the request, such as a `code` with spaces in it. */
  | 'refused'

/** What `join` throws. Its message says what to do about it, and is meant for you, not for players. */
export type JoinError = Error & {
  /** For your code to check, such as `'full'`. */
  readonly reason: EndReason
}

/** All of them are optional. A name that isn't here throws an error, so a typo doesn't go unnoticed. */
export type JoinOptions = {
  /** From 1 to 200, and 8 unless you say so. Screens don't count. Whoever opens the room decides. */
  maxPlayers?: number
  /** `screen` for a TV, and `controller` for the phones that play along with it. `player` unless you say so. */
  role?: 'player' | 'screen' | 'controller'
  /** The page phones open instead of the game itself, such as `phone/`. It has to be in the same build. */
  phone?: string
  /** For a game that asks for a name itself. Otherwise it's the one typed on the join page, or the one of their account. */
  name?: string
  /** For a game that asks for a code itself: 4 to 8 letters and digits. Otherwise it's the room they were invited to, or a new one. */
  code?: string
  /** With a `code`: `true` makes the room if it isn't there, and `'only'` never joins someone else's. `false` unless you say so. */
  create?: boolean | 'only'
  /** The game's name in its address on Devs Listened. Only needed when it runs somewhere else, such as on your computer. */
  game?: string
  /**
   * `true` keeps the game going while this player looks at another tab or window, for as long as they're in a room.
   * Otherwise the browser stops it, and when that's the host, it stops for everyone. Your `requestAnimationFrame` loop
   * just goes on. `false` unless you say so.
   */
  runHidden?: boolean
  /** A class with the shape of a `WebSocket`, in place of our server. For a practice page that plays without one. */
  socket?: new (address: string) => any
}

/** A public room, as in the list. Its `code` is for `join`. */
export type OpenRoom<About = any> = {
  /** For `join({ code })`. */
  readonly code: string
  /** The name of whoever runs the game. Show it with `textContent`. */
  readonly host: string | undefined
  /** How many play now. */
  readonly players: number
  /** How many can. */
  readonly maxPlayers: number
  /** What the host said about it with `makePublic`. Check it, as a player could write anything. */
  readonly about: About
}

/** For `playOnline`: the same as for `join`, without `code` and `create`. */
export type OnlineOptions<About = any> = Omit<JoinOptions, 'code' | 'create'> & {
  /** What the list says about a room that this opens, such as the map. At most 1 KB. */
  about?: object
  /** Which rooms will do, such as those with the same map. All of them unless you say so. */
  fits?: (room: OpenRoom<About>) => boolean
}

/** What `join` gives you. */
export type Room<G extends Game = any> = {
  /** Five letters that friends can type. */
  readonly code: string
  /** The address friends open to join. Put it in a QR code. */
  readonly link: string
  /** You. */
  readonly me: Player<G>
  /** Everyone who plays, you too, in the order they joined. A TV isn't one of them. */
  readonly players: Player<G>[]
  /** `players` without you. */
  readonly others: Player<G>[]
  /** How many can play. */
  readonly maxPlayers: number
  /** Whose browser runs the game. Nobody when it runs on the server. */
  readonly host: Player<G> | undefined
  /** Whether your browser is the one that runs the game. It can change, so check it each time. */
  readonly isHost: boolean
  /** Everything the host has shared. Change it with `share()`. */
  readonly shared: Readonly<Partial<Part<G, 'shared'>>>
  /** What the host shows you. */
  readonly view: Part<G, 'view'> | undefined
  /** You're back in your old seat, because the page was loaded again. */
  readonly returned: boolean

  /**
   * Runs for each player: those who are here, you too, and everyone who joins later. What it returns runs when they leave.
   *
   * @example
   * room.onPlayer((player) => { const car = addCar(player); return () => car.remove() })
   *
   * @returns A function that stops it. It doesn't clean up the players who are still here.
   */
  onPlayer(run: (player: Player<G>) => void | (() => void)): () => void
  /** Everything the host has placed. */
  readonly things: Thing<G>[]
  /** The thing with this name. */
  thing(id: string): Thing<G> | undefined
  /**
   * Runs for each thing: those that are here, and everything the host places later. For the host too. What it returns
   * runs when it's removed.
   *
   * @example
   * room.onThing((thing) => { const enemy = addEnemy(thing.id); return () => enemy.remove() })
   *
   * @returns A function that stops it. It doesn't clean up the things that are still here.
   */
  onThing(run: (thing: Thing<G>) => void | (() => void)): () => void
  /**
   * Puts something in the room, or changes it: a ball, an enemy, a door. Call it every frame if you like: it sends what
   * changed, 20 times a second. Those who join later get it too, and so does the next host. `null` deletes a value.
   * Only the host can, and anyone else gets a warning in the console.
   *
   * @throws When the values have a name every thing has already, such as `id`.
   */
  place(id: string, values: { [K in keyof Part<G, 'thing'>]?: Part<G, 'thing'>[K] | null }): void
  /** Takes a thing out of the room. Only the host can. */
  remove(thing: string | { readonly id: string }): void
  /**
   * Your position, score and so on, which everyone can read as `player.x`. Call it every frame if you like: it sends
   * what changed, 20 times a second. `null` deletes a value.
   *
   * @throws When it's over 16 KB in all, or changes something every player has already, such as `name`.
   */
  set(values: { [K in keyof Part<G, 'player'>]?: Part<G, 'player'>[K] | null }): void
  /**
   * What the whole room needs, also those who join later. Everyone can read it as `room.shared`. `null` deletes a value.
   * Only the host can, and anyone else gets a warning in the console.
   *
   * @throws When one value is over 60 KB. The whole room can have 256 KB.
   */
  share(values: { [K in keyof Part<G, 'shared'>]?: Part<G, 'shared'>[K] | null }): void
  /**
   * Something that happens once. It goes to everyone else, unless you say who it's for. Those who join later don't get it.
   * While your connection is down, the first 64 wait for it. Bytes, such as a `Uint8Array`, arrive as a `Uint8Array`.
   *
   * @throws When it's over 512 KB, or has the name of one of the room's own events.
   */
  send<K extends Name<Part<G, 'messages'>>>(name: K, data?: Part<G, 'messages'>[K], to?: To): void
  /**
   * What a player sees, such as a phone's buttons or a hand of cards. It replaces what you showed them before, and they
   * still have it after a reload. Without `to` it's for all other players who are here now, not those who join later.
   * Only the host can, and anyone else gets a warning in the console.
   *
   * @throws When it's over 60 KB.
   */
  show(view: Part<G, 'view'>, to?: To): void
  /**
   * Asks all other players a question, unless you say who it's for. Only the host can.
   *
   * @param question Anything you like. They have 30 `seconds` unless you say so.
   * @returns The answers by player id, once everyone has answered or the time is up. Whoever left or didn't answer isn't in them.
   */
  ask(question: Part<G, 'question'> & { seconds?: number }, to?: To): Promise<Record<string, Part<G, 'answer'>>>
  /** Answers the question from the last `question` event. Only the first answer counts. */
  answer(value: Part<G, 'answer'>): void
  /** The time in milliseconds, the same for everyone. Share when something ends, not how long is left. */
  now(): number
  /** The player or TV with this id. */
  find(id: string): Player<G> | undefined
  /** Removes a player for good. Only the host can, and not while its own connection is down. */
  kick(player: string | { readonly id: string }): void
  /**
   * Puts the room in the list that `DevsListened.publicRooms()` gives, so that anyone can join without a code. Call it
   * again when something changes. It stays there when someone else becomes the host. Only the host can.
   *
   * @param about What the list should say, such as the map. At most 1 KB.
   */
  makePublic(about?: object): void
  /** Takes the room off that list. Friends can still join with the code. Only the host can. */
  makePrivate(): void
  /** Gives up your seat. The room goes on without you. */
  leave(): void

  /** Your own connection dropped, or came back. It reconnects by itself. Each `on` returns a function that stops listening. */
  on(event: 'online' | 'offline', run: () => void): () => void
  /**
   * `join`: someone new. `away`: their connection dropped, or their phone locked. `back`: they're here again.
   * `change`: they set something, or have a new name. These also run for a TV.
   */
  on(event: 'join' | 'away' | 'back' | 'change', run: (player: Player<G>) => void): () => void
  /** They won't come back: they `left`, were `gone` for two minutes, or the host `removed` them. */
  on(event: 'leave', run: (player: Player<G>, why: 'left' | 'gone' | 'removed') => void): () => void
  /** Someone else is the host now. Check `room.isHost`, as it may be you. */
  on(event: 'host', run: (host: Player<G> | undefined) => void): () => void
  /** The host shared something. You get only what changed, and `null` for what was deleted. */
  on(event: 'share', run: (values: { [K in keyof Part<G, 'shared'>]?: Part<G, 'shared'>[K] | null }) => void): () => void
  /** The host shows you something else. Also runs right away with the view there is now. */
  on(event: 'view', run: (view: Part<G, 'view'>) => void): () => void
  /** The host asks you something, with the `seconds` that are left. Also runs right away with a question you haven't answered. */
  on(event: 'question', run: (question: Part<G, 'question'> & { seconds: number }) => void): () => void
  /** For the host: someone answered, before `ask` has all answers. */
  on(event: 'answer', run: (player: Player<G>, answer: Part<G, 'answer'>) => void): () => void
  /** The room is over for you, and nothing else will happen in it. */
  on(event: 'end', run: (reason: EndReason) => void): () => void
  /** Every message, whatever its name. */
  on(event: '*', run: (name: string, data: any, from: Player<G>) => void): () => void
  /** One of your own messages. Check what's in it, as a player could send anything. */
  on<K extends Name<Part<G, 'messages'>>>(name: K, run: (data: Part<G, 'messages'>[K], from: Player<G>) => void): () => void
}

/** What the script adds to the page. */
export type DevsListened = {
  /**
   * Joins the room this player was invited to, goes back to the one they were in before a reload, or opens a new one.
   * If they are in a room already, they leave it.
   *
   * @throws A `JoinError`, with a `reason` such as `'full'`. Within about 15 seconds when the server can't be reached.
   */
  join<G extends Game = any>(options?: JoinOptions): Promise<Room<G>>
  /**
   * For a game you can also play alone. Adds "Play with friends" to the site's menu, and runs once there is a room:
   * when they invite someone, were invited themselves, or loaded the page again while playing together. It runs again
   * if they play together a second time.
   *
   * @param failed Runs when they can't join. Without it, the reason is in the console.
   */
  withFriends<G extends Game = any>(options: JoinOptions, run: (room: Room<G>) => void, failed?: (error: JoinError) => void): void
  /**
   * Plays with strangers: joins the fullest public room with space, or opens one that others can join.
   *
   * @throws A `JoinError` with the reason `offline` when the server can't be reached.
   */
  playOnline<G extends Game = any>(options?: OnlineOptions): Promise<Room<G>>
  /**
   * The public rooms of this game, the fullest first. Join one with `join({ code })`, which can still throw `full`.
   *
   * @param game Another game's name. Only needed with the `game` option.
   * @throws A `JoinError` with the reason `offline` when the server can't be reached.
   */
  publicRooms<About = any>(game?: string): Promise<OpenRoom<About>[]>
  /** Opens the site's invite sheet. False when the game isn't played on the site, so show the code yourself. */
  invite(): boolean
  /** The code of the room this player was invited to. */
  readonly invitedTo: string | null
  /** The name typed on the join page, or the one of their account. Can be empty, and the site can send it a moment after the page loads. */
  readonly name: string
  /** The room they are in now. */
  readonly room: Room | null
}

declare global {
  const DevsListened: DevsListened
  interface Window {
    DevsListened: DevsListened
    /** The same as the `socket` option, for every room on the page. */
    DL_SOCKET?: new (address: string) => any
  }
}
