import type { Ball, Vec } from "@rps/physics";
import type { Pose } from "@rps/protocol";
import { cuePose, referencePose } from "../player/geometry.js";
import type { FigureView } from "./stance.js";

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const swing = (a: number, b: number, t: number) =>
  a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
function between(a: Pose, b: Pose, t: number): Pose {
  const from = a.aim,
    to = b.aim;
  return {
    ...b,
    x: mix(a.x, b.x, t),
    y: mix(a.y, b.y, t),
    yaw: swing(a.yaw, b.yaw, t),
    pitch: mix(a.pitch, b.pitch, t),
    crouch: mix(a.crouch, b.crouch, t),
    aim:
      from && to
        ? {
            rest: to.rest,
            azimuthRad: swing(from.azimuthRad, to.azimuthRad, t),
            elevationRad: mix(from.elevationRad, to.elevationRad, t),
            tipOffsetXMeter: mix(from.tipOffsetXMeter, to.tipOffsetXMeter, t),
            tipOffsetZMeter: mix(from.tipOffsetZMeter, to.tipOffsetZMeter, t),
            stroke: mix(from.stroke, to.stroke, t),
          }
        : to,
    rule:
      a.rule && b.rule
        ? {
            x: mix(a.rule.x, b.rule.x, t),
            y: mix(a.rule.y, b.rule.y, t),
            yaw: swing(a.rule.yaw, b.rule.yaw, t),
            height: mix(a.rule.height, b.rule.height, t),
            held: mix(a.rule.held, b.rule.held, t),
            hand: mix(a.rule.hand, b.rule.hand, t),
          }
        : b.rule,
  };
}
// The line as the other player sees it. An impossible one is not drawn.
function held(
  white: Vec,
  { stroke, rest: _, ...aim }: NonNullable<Pose["aim"]>,
) {
  try {
    return cuePose(white, { ...aim, contactModel: "dynamic" }, stroke);
  } catch {
    return undefined;
  }
}
// The other player, drawn slightly late so that it moves without jumps.
export function remote() {
  let from: Pose | undefined,
    to: Pose | undefined,
    current: Pose | undefined,
    white: Vec | undefined,
    since = 0,
    span = 1,
    struck = false;
  return {
    receive(pose: Pose, now: number) {
      const far =
        !current || Math.hypot(pose.x - current.x, pose.y - current.y) > 0.6;
      from = far ? pose : current;
      span = Math.min(180, Math.max(50, now - since));
      since = now;
      to = pose;
    },
    clear() {
      from = to = current = white = undefined;
      struck = false;
    },
    // Where it stands, for whoever gives it a thrust.
    get body() {
      return current;
    },
    get walking() {
      return !!to && current !== to;
    },
    view(now: number, balls: readonly Ball[]): FigureView | undefined {
      if (!from || !to) return;
      const t = (now - since) / span;
      current = t >= 1 ? to : between(from, to, Math.max(0, t));
      const { aim, rule, ...rest } = current,
        ball = balls.find((b) => !b.id);
      if (!aim) struck = false;
      else if (ball?.state !== "REST") struck = true;
      // The cue keeps the line of the shot after the white has left.
      if (!struck && ball?.state === "REST") white = [...ball.p];
      return {
        ...rest,
        stroke: aim?.stroke ?? 0,
        rest: !!aim?.rest,
        hold: rule?.held,
        // The cue over the table as a ruler is seen too.
        cue: rule
          ? referencePose(rule)
          : aim && white
            ? held(white, aim)
            : undefined,
      };
    },
  };
}
