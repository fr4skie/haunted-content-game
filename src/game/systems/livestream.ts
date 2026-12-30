import { COMMENTS, COMMENT_NAMES, type CommentTag } from '../config/comments'
import { clamp, damp, pick } from '../core/math'

export interface Comment {
  id: number
  name: string
  text: string
}

/** Simulated audience. Nothing here touches a real streaming service. */
export class Livestream {
  viewers = 23
  peakViewers = 23
  likes = 0
  totalComments = 0
  comments: Comment[] = []
  private hype = 0
  private likeCarry = 0
  private nextComment = 3
  private recent: string[] = []

  /** A notable moment: raises interest and usually triggers a comment. */
  moment(tag: CommentTag, strength: number) {
    this.hype = clamp(this.hype + strength, 0, 1.5)
    this.likes += Math.round(strength * 34)
    this.nextComment = Math.min(this.nextComment, 0.5)
    this.say(tag)
  }

  update(dt: number, state: { tag: CommentTag; tension: number; missionSec: number }) {
    this.hype = Math.max(0, this.hype - dt * 0.035)
    const target =
      31 + state.missionSec * 0.16 + state.tension * 190 + this.hype * 420
    this.viewers += (target - this.viewers) * damp(0.22, dt)
    this.peakViewers = Math.max(this.peakViewers, Math.round(this.viewers))

    this.likeCarry += dt * this.viewers * (0.002 + state.tension * 0.008 + this.hype * 0.01)
    const whole = Math.floor(this.likeCarry)
    this.likes += whole
    this.likeCarry -= whole

    this.nextComment -= dt
    if (this.nextComment <= 0) {
      this.say(state.tag)
      this.nextComment = 7 - state.tension * 4.5 + Math.random() * 3
    }
  }

  private say(tag: CommentTag) {
    const fresh = COMMENTS[tag].filter((t) => !this.recent.includes(t))
    const text = pick(fresh.length ? fresh : COMMENTS[tag])
    this.recent = [...this.recent, text].slice(-12)
    this.totalComments++
    this.comments = [
      ...this.comments,
      { id: this.totalComments, name: pick(COMMENT_NAMES), text },
    ].slice(-5)
  }
}
