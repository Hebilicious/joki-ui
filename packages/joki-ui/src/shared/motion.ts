/* Rubber-band resistance, least-squares velocity tracking, and spring solver shared by
   JokiDrawer and JokiCarousel.

   Adapted from ui-sdk's motion primitives (https://github.com/vercel-labs/ui,
   packages/core/src/foundation/motion/{velocity,rubber-band,spring}.ts, commit
   c4d98a8eac75150671bf9cc6b10d8ecdc30ab072). ui-sdk is Copyright 2026 Vercel, Inc., licensed
   under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 */

export const VELOCITY_DEFAULTS = {
  horizon: 70,
  staleAfter: 40,
  maxVelocity: 8,
} as const;

export function rubberBand(overshoot: number, dimension: number, coefficient: number): number {
  if (overshoot <= 0 || dimension <= 0) return 0;
  return (1 - 1 / ((overshoot * coefficient) / dimension + 1)) * dimension;
}

function linearSlope(samples: readonly { readonly time: number; readonly position: number }[]): number {
  let meanTime = 0;
  let meanPosition = 0;
  for (const sample of samples) {
    meanTime += sample.time / samples.length;
    meanPosition += sample.position / samples.length;
  }
  let covariance = 0;
  let variance = 0;
  for (const sample of samples) {
    const dt = sample.time - meanTime;
    covariance += dt * (sample.position - meanPosition);
    variance += dt * dt;
  }
  return variance > 0 ? covariance / variance : 0;
}

function leastSquaresVelocity(
  samples: readonly { readonly time: number; readonly position: number }[],
): number {
  if (samples.length < 2) return 0;
  if (samples.length < 4) return linearSlope(samples);
  const newest = samples[samples.length - 1]!.time;
  let s0 = 0;
  let s1 = 0;
  let s2 = 0;
  let s3 = 0;
  let s4 = 0;
  let x0 = 0;
  let x1 = 0;
  let x2 = 0;
  for (const sample of samples) {
    const t = sample.time - newest;
    const x = sample.position;
    const t2 = t * t;
    s0 += 1;
    s1 += t;
    s2 += t2;
    s3 += t2 * t;
    s4 += t2 * t2;
    x0 += x;
    x1 += x * t;
    x2 += x * t2;
  }
  const determinant =
    s0 * (s2 * s4 - s3 * s3) - s1 * (s1 * s4 - s3 * s2) + s2 * (s1 * s3 - s2 * s2);
  if (Math.abs(determinant) < 1e-9) return linearSlope(samples);
  const numerator =
    s0 * (x1 * s4 - s3 * x2) - x0 * (s1 * s4 - s3 * s2) + s2 * (s1 * x2 - x1 * s2);
  return numerator / determinant;
}

export function createVelocityTracker(capacity = 20) {
  const samples: { time: number; position: number }[] = [];

  return {
    add(time: number, position: number) {
      const last = samples[samples.length - 1];
      if (last !== undefined && time <= last.time) return;
      samples.push({ time, position });
      if (samples.length > capacity) samples.shift();
    },
    velocity(now: number): number {
      const newest = samples[samples.length - 1];
      if (
        samples.length < 2 ||
        newest === undefined ||
        now - newest.time > VELOCITY_DEFAULTS.staleAfter
      ) {
        return 0;
      }
      const recent = samples.filter((sample) => newest.time - sample.time <= VELOCITY_DEFAULTS.horizon);
      const slope = leastSquaresVelocity(recent);
      return Math.max(-VELOCITY_DEFAULTS.maxVelocity, Math.min(VELOCITY_DEFAULTS.maxVelocity, slope));
    },
    reset() {
      samples.length = 0;
    },
  };
}

export function solveSpring(
  response: number,
  dampingRatio: number,
  displacement: number,
  velocity: number,
) {
  const omega = (2 * Math.PI) / (response * 1000);
  if (Math.abs(dampingRatio - 1) < 1e-6) {
    const b = velocity + omega * displacement;
    return {
      position: (t: number) => Math.exp(-omega * t) * (displacement + b * t),
      velocity: (t: number) => Math.exp(-omega * t) * (b - omega * (displacement + b * t)),
    };
  }
  const decay = dampingRatio * omega;
  const damped = omega * Math.sqrt(1 - dampingRatio * dampingRatio);
  const b = (velocity + decay * displacement) / damped;
  return {
    position: (t: number) =>
      Math.exp(-decay * t) * (displacement * Math.cos(damped * t) + b * Math.sin(damped * t)),
    velocity: (t: number) => {
      const cos = Math.cos(damped * t);
      const sin = Math.sin(damped * t);
      return (
        Math.exp(-decay * t) *
        ((b * damped - decay * displacement) * cos - (displacement * damped + decay * b) * sin)
      );
    },
  };
}

export function settleTime(solver: ReturnType<typeof solveSpring>): number {
  for (let t = 0; t <= 10_000; t += 1) {
    if (Math.abs(solver.position(t)) <= 0.5 && Math.abs(solver.velocity(t)) <= 0.02) return t;
  }
  return 10_000;
}
