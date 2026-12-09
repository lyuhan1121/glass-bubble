use std::f32::consts::{PI, TAU};

use super::{flight_waypoint, Animal, Building, FlightArea, V};

pub(super) struct VisitorInspection {
    center: V,
    radius: f32,
    count: usize,
    elapsed: f32,
    inspectors: Vec<Inspector>,
    missed: Vec<u32>,
    ring_clear: Option<bool>,
}

struct Inspector {
    actor: u32,
    delay: f32,
    engaged: bool,
    approach_time: f32,
    progress: f32,
    orbiting: bool,
    complete: bool,
}

impl VisitorInspection {
    pub(super) fn new(center: V, radius: f32, count: usize) -> Option<Self> {
        if ![center.x, center.y, center.z, radius]
            .iter()
            .all(|n| n.is_finite())
            || center.y < 2.8
            || !(1.9..=8.).contains(&radius)
        {
            return None;
        }
        Some(Self {
            center,
            radius,
            count,
            elapsed: 0.,
            inspectors: Vec::new(),
            missed: Vec::new(),
            ring_clear: None,
        })
    }

    pub(super) fn blocks_flight(&self, from: V, to: V, size: f32) -> bool {
        // The ring is 1.3 units outside the visitor's measured geometry.
        let radius = self.radius - 1.3 + 0.68 * size;
        let start = from.sub(self.center);
        let step = to.sub(from);
        let dot = start.x * step.x + start.y * step.y + start.z * step.z;
        if start.len2() < radius * radius {
            // An already overlapping creature may leave without being teleported.
            return dot < 0.;
        }
        let t = (-dot / step.len2().max(0.000001)).clamp(0., 1.);
        start.add(step.mul(t)).len2() < radius * radius
    }

    fn point(&self, angle: f32) -> V {
        self.center.add(V::new(
            angle.cos() * self.radius,
            0.,
            angle.sin() * self.radius,
        ))
    }

    fn angle(&self, position: V) -> f32 {
        let radial = position.sub(self.center);
        radial.z.atan2(radial.x)
    }

    fn eligible(actor: &Animal) -> bool {
        actor.alive()
            && actor.grown()
            && actor.activity == 0
            && actor.p.y > 2.6
            && actor.cloak < 0.25
            && !actor.exiting
            && !actor.water_crossed
            && actor.passage_goal.is_none()
            && actor.slot.is_none()
            && actor.group.is_none()
    }

    pub(super) fn select(
        &mut self,
        actors: &[Animal],
        buildings: &[Building],
        flight: &FlightArea,
        dt: f32,
    ) {
        self.elapsed += dt;
        for inspector in &mut self.inspectors {
            if !inspector.complete
                && !actors
                    .iter()
                    .any(|actor| actor.id == inspector.actor && Self::eligible(actor))
            {
                inspector.complete = true;
            }
        }
        self.inspectors.retain(|inspector| {
            if inspector.complete && !inspector.engaged {
                self.missed.push(inspector.actor);
                false
            } else {
                true
            }
        });
        if self.inspectors.len() == self.count
            || (!self.inspectors.is_empty()
                && self.inspectors.iter().all(|inspector| inspector.complete)
                && self.missed.is_empty())
        {
            return;
        }
        if self.ring_clear == Some(false) {
            return;
        }
        if self.ring_clear.is_none() {
            let mut previous = self.point(0.);
            let clear = (1..=24).all(|i| {
                let position = self.point(i as f32 * TAU / 24.);
                let safe = position.x >= flight.min_x
                    && position.x <= flight.max_x
                    && position.z >= flight.min_z
                    && position.z <= flight.max_z
                    && buildings
                        .iter()
                        .all(|building| !building.intersects(previous, position));
                previous = position;
                safe
            });
            self.ring_clear = Some(clear);
            if !clear {
                return;
            }
        }
        let mut candidates: Vec<_> = actors
            .iter()
            .filter(|actor| {
                Self::eligible(actor)
                    && !self.missed.contains(&actor.id)
                    && !self.inspectors.iter().any(|entry| entry.actor == actor.id)
            })
            .filter_map(|actor| {
                let distance = actor.p.sub(self.center).len2();
                (distance < 196.).then_some((distance, actor))
            })
            .collect();
        candidates.sort_unstable_by(|a, b| a.0.total_cmp(&b.0).then(a.1.id.cmp(&b.1.id)));
        for (_, actor) in candidates {
            let angle = self.angle(actor.p);
            if flight_waypoint(actor.p, self.point(angle), buildings)
                .sub(actor.p)
                .len2()
                < 0.0001
                && self.point(angle).sub(actor.p).len2() > 0.1
            {
                continue;
            }
            self.inspectors.push(Inspector {
                actor: actor.id,
                delay: self.elapsed + self.inspectors.len() as f32 * 0.8,
                engaged: false,
                approach_time: 0.,
                orbiting: false,
                progress: 0.,
                complete: false,
            });
            if self.inspectors.len() == self.count {
                break;
            }
        }
    }

    pub(super) fn includes(&self, actor: u32) -> bool {
        self.inspectors
            .iter()
            .any(|inspector| inspector.actor == actor && !inspector.complete)
    }

    pub(super) fn step(
        &mut self,
        actor: &mut Animal,
        buildings: &[Building],
        dt: f32,
    ) -> Option<V> {
        let index = self.inspectors.iter().position(|inspector| {
            inspector.actor == actor.id && !inspector.complete && self.elapsed >= inspector.delay
        })?;
        if !Self::eligible(actor) {
            self.inspectors[index].complete = true;
            return None;
        }
        let inspector = &self.inspectors[index];
        let old = actor.p;
        let angle = self.angle(old);
        let entry = self.point(angle);
        let orbiting = inspector.orbiting || entry.sub(old).len() < 0.38;
        let goal = if orbiting {
            // Aim one chord ahead, continuously correcting the actual trajectory back to the ring.
            let lookahead = (1.7 / self.radius).min(0.75);
            self.point(angle + lookahead)
        } else {
            flight_waypoint(old, entry, buildings)
        };
        let desired = goal.sub(old).mul(2.8).limit(3.1);
        let velocity = actor
            .v
            .add(desired.sub(actor.v).limit(5.5).mul(dt))
            .limit(3.1);
        let proposed = old.add(velocity.mul(dt));
        let clear = |position| {
            !self.blocks_flight(old, position, actor.size())
                && !buildings
                    .iter()
                    .any(|building| building.intersects(old, position))
        };
        let position = if proposed.y >= 2.6 && clear(proposed) {
            proposed
        } else {
            let alternative = old.add(desired.mul(dt));
            if alternative.y >= 2.6 && clear(alternative) {
                alternative
            } else {
                old
            }
        };
        actor.p = position;
        actor.v = position.sub(old).mul(1. / dt);
        let progress = if orbiting {
            let delta = (self.angle(position) - angle + PI).rem_euclid(TAU) - PI;
            (inspector.progress + delta).max(0.)
        } else {
            0.
        };
        let inspector = &mut self.inspectors[index];
        inspector.orbiting = orbiting;
        inspector.engaged |= position.sub(self.center).len() <= self.radius + 1.25;
        if !orbiting {
            inspector.approach_time += dt;
            if inspector.approach_time >= 9. {
                inspector.complete = true;
            }
        }
        inspector.progress = progress;
        if progress >= TAU {
            inspector.complete = true;
            actor.timer = 0.;
        }
        Some(self.center)
    }

    pub(super) fn write_snapshot(&self, out: &mut Vec<f32>) {
        if self.inspectors.is_empty() {
            out.extend_from_slice(&[1., 0., 0.]);
        }
        for inspector in &self.inspectors {
            let phase = if inspector.complete {
                4.
            } else if inspector.orbiting {
                3.
            } else if self.elapsed >= inspector.delay {
                2.
            } else {
                1.
            };
            out.extend_from_slice(&[phase, inspector.actor as f32, inspector.progress.min(TAU)]);
        }
    }
}

pub(super) fn face_visitor(actor: &mut Animal, center: V) {
    let delta = center.sub(actor.p);
    if delta.len2() > 0.0001 {
        actor.yaw = delta.x.atan2(delta.z) + PI;
        actor.pitch = (delta.y / delta.len()).clamp(-1., 1.).asin();
    }
}
