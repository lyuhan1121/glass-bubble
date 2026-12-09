//! Authoritative ecosystem, independent of Three.js, the DOM, and wall-clock timing.
//! The browser worker owns this world. The main thread only presents snapshots.
use std::cell::RefCell;
use std::collections::HashMap;
mod visitor;
mod water;
use visitor::{face_visitor, VisitorInspection};
use water::Water;

#[derive(Clone, Copy, Debug, Default)]
struct V {
    x: f32,
    y: f32,
    z: f32,
}
impl V {
    fn new(x: f32, y: f32, z: f32) -> Self {
        Self { x, y, z }
    }
    fn add(self, b: Self) -> Self {
        Self::new(self.x + b.x, self.y + b.y, self.z + b.z)
    }
    fn sub(self, b: Self) -> Self {
        Self::new(self.x - b.x, self.y - b.y, self.z - b.z)
    }
    fn mul(self, s: f32) -> Self {
        Self::new(self.x * s, self.y * s, self.z * s)
    }
    fn len2(self) -> f32 {
        self.x * self.x + self.y * self.y + self.z * self.z
    }
    fn len(self) -> f32 {
        self.len2().sqrt()
    }
    fn limit(self, n: f32) -> Self {
        let l = self.len();
        if l > n && l > 0. {
            self.mul(n / l)
        } else {
            self
        }
    }
    fn lerp(self, b: Self, a: f32) -> Self {
        self.add(b.sub(self).mul(a))
    }
    fn cell(self, s: f32) -> (i32, i32, i32) {
        (
            (self.x / s).floor() as i32,
            (self.y / s).floor() as i32,
            (self.z / s).floor() as i32,
        )
    }
    fn put(self, out: &mut Vec<f32>) {
        out.extend_from_slice(&[self.x, self.y, self.z]);
    }
}
fn random(seed: &mut u32) -> f32 {
    *seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
    (*seed as f64 / 4294967296.) as f32
}
fn smooth(x: f32, a: f32, b: f32) -> f32 {
    let u = ((x - a) / (b - a)).clamp(0., 1.);
    u * u * (3. - 2. * u)
}
fn hash(n: f32, seed: f32) -> f32 {
    let a = (n + seed).rem_euclid(251.);
    (a * a * 17. + a * 59. + 37.).rem_euclid(251.) / 250.
}
fn noise(x: f32, seed: f32) -> f32 {
    let n = x.floor();
    let f = x - n;
    let w = f * f * (3. - 2. * f);
    hash(n, seed) * (1. - w) + hash(n + 1., seed) * w
}
fn sway(t: f32, seed: f32, rate: f32, amp: f32, delay: f32, size: f32, u: f32) -> V {
    let a = 0.08 + 0.92 * smooth(noise(t * 0.09 + seed * 0.37, seed + 87.), 0.23, 0.72);
    let x = (noise(t * rate + u * 0.8 + delay, seed) * 2. - 1.) * 0.95
        + (noise(t * rate * 2.17 + u * 1.2 + delay, seed + 31.) * 2. - 1.) * 0.23;
    let z = (noise(t * rate * 0.81 + u * 0.7 + delay, seed + 59.) * 2. - 1.) * 0.85
        + (noise(t * rate * 1.73 + u * 1.1 + delay, seed + 113.) * 2. - 1.) * 0.18;
    V::new(x, 0., z).mul(size * u * u * amp * a)
}
type Cells = HashMap<(i32, i32, i32), Vec<usize>>;
#[derive(Clone, Copy)]
struct FlightArea {
    min_x: f32,
    max_x: f32,
    min_z: f32,
    max_z: f32,
}
impl FlightArea {
    fn from_habitat(buildings: &[Building], water: &Water) -> Self {
        let mut a = Self {
            min_x: -77.,
            max_x: 85.,
            min_z: -42.,
            max_z: 42.,
        };
        for b in buildings {
            a.min_x = a.min_x.min(b.min.x);
            a.max_x = a.max_x.max(b.max.x);
            a.min_z = a.min_z.min(b.min.z);
            a.max_z = a.max_z.max(b.max.z);
        }
        for station in &water.stations {
            a.min_x = a.min_x.min(station.p.x);
            a.max_x = a.max_x.max(station.p.x);
            a.min_z = a.min_z.min(station.p.z);
            a.max_z = a.max_z.max(station.p.z);
        }
        // The safe air around the habitat belongs to the animals too. Predator
        // placement must never define their movement boundary.
        a.min_x -= 12.;
        a.max_x += 12.;
        a.min_z -= 12.;
        a.max_z += 12.;
        a
    }
    fn target(self, c: &mut Animal) -> V {
        let rx = random(&mut c.seed);
        let rz = random(&mut c.seed);
        let ry = random(&mut c.seed);
        let width = self.max_x - self.min_x;
        let depth = self.max_z - self.min_z;
        // Individual home patches cover the whole meadow; occasional trips cross patches.
        let u = ((c.id.wrapping_mul(2654435761)) as f64 / 4294967296.) as f32;
        let x = if c.kind == 1 {
            1.2 + rx * 6.1
        } else if c.kind == 0 {
            if rx < 0.2 {
                self.min_x + rx * 5. * width
            } else {
                self.min_x + u * width + (rx - 0.6) * width * 0.5
            }
        } else {
            4. + (u - 0.5) * width * 0.65 + (rx - 0.5) * width * 0.25
        };
        let y = if c.kind == 0 {
            if hash(c.id as f32, 37.) < 0.5 {
                32. + ry * 22.
            } else {
                12. + ry * 18.
            }
        } else if c.kind == 1 {
            3.5 + ry * 4.5
        } else {
            14. + ry * 20.
        };
        let spread = if c.kind == 0 {
            depth * 0.25
        } else if c.kind == 1 {
            5.
        } else {
            depth * 0.22
        };
        let outer_trip = (c.kind == 0 && rz < 0.6) || (c.kind == 2 && rz < 0.3);
        let z = if outer_trip {
            // Deliberately visit the open air beyond the flower belts, rather
            // than merely permitting it at a rarely reached boundary.
            let inset = 2. + rz * 8.;
            if c.home < 0. {
                self.min_z + inset
            } else {
                self.max_z - inset
            }
        } else {
            c.home + (rz - 0.5) * spread * 2.
        };
        V::new(
            x.clamp(self.min_x, self.max_x),
            y,
            z.clamp(self.min_z, self.max_z),
        )
    }
}
#[derive(Clone, Copy)]
struct Building {
    min: V,
    max: V,
}
impl Building {
    fn intersects(self, a: V, b: V) -> bool {
        self.intersects_padded(a, b, 1.05)
    }
    fn intersects_padded(self, a: V, b: V, padding: f32) -> bool {
        let mut lo: f32 = 0.;
        let mut hi: f32 = 1.;
        for (p, q, min, max) in [
            (a.x, b.x, self.min.x - padding, self.max.x + padding),
            (a.y, b.y, self.min.y - padding, self.max.y + padding),
            (a.z, b.z, self.min.z - padding, self.max.z + padding),
        ] {
            let d = q - p;
            if d.abs() < 0.00001 {
                if p < min || p > max {
                    return false;
                }
            } else {
                let t = (min - p) / d;
                let u = (max - p) / d;
                lo = lo.max(t.min(u));
                hi = hi.min(t.max(u));
                if lo > hi {
                    return false;
                }
            }
        }
        true
    }
    fn clearance(self, p: V) -> f32 {
        V::new(
            p.x - p.x.clamp(self.min.x, self.max.x),
            p.y - p.y.clamp(self.min.y, self.max.y),
            p.z - p.z.clamp(self.min.z, self.max.z),
        )
        .len()
    }
    fn blocks_flight(self, a: V, b: V) -> bool {
        if !self.contains(a) {
            return self.intersects(a, b);
        }
        let clearance = self.clearance(a);
        // A doorway can leave an animal inside the padded safety envelope.
        // It may move out or tangentially, never turn through the actual wall.
        clearance > 0.
            && (self.intersects_padded(a, b, 0.) || self.clearance(b) + 0.00001 < clearance)
    }
    fn contains(self, p: V) -> bool {
        p.x > self.min.x - 1.05
            && p.x < self.max.x + 1.05
            && p.z > self.min.z - 1.05
            && p.z < self.max.z + 1.05
            && p.y < self.max.y + 1.05
    }
}
fn flight_waypoint(p: V, target: V, buildings: &[Building]) -> V {
    let mut roof: f32 = 0.;
    let mut obstacle = None;
    let mut nearest = f32::INFINITY;
    for b in buildings {
        if b.intersects(p, target) {
            roof = roof.max(b.max.y + 1.2);
            let distance = V::new(
                p.x.clamp(b.min.x - 0.7, b.max.x + 0.7) - p.x,
                0.,
                p.z.clamp(b.min.z - 0.7, b.max.z + 0.7) - p.z,
            )
            .len2();
            if distance < nearest {
                nearest = distance;
                obstacle = Some(*b);
            }
        }
    }
    if let Some(b) = obstacle {
        // Prefer a visible side of the nearest obstacle over a mandatory
        // vertical elevator. The full building set still checks the detour.
        let height = p.y + (target.y - p.y).clamp(-2., 2.);
        let candidates = [
            V::new(b.min.x - 1.4, height, b.min.z - 1.4),
            V::new(b.min.x - 1.4, height, b.max.z + 1.4),
            V::new(b.max.x + 1.4, height, b.min.z - 1.4),
            V::new(b.max.x + 1.4, height, b.max.z + 1.4),
        ];
        let mut corners = candidates.map(|q| {
            let remaining = if !b.intersects(q, target) {
                q.sub(target).len()
            } else {
                // Include the next visible corner in the cost. A straight-line
                // estimate through the same wall makes the near corner look
                // cheapest forever and causes a back-and-forth limit cycle.
                candidates
                    .iter()
                    .filter(|&&r| !b.intersects(q, r) && !b.intersects(r, target))
                    .map(|r| q.sub(*r).len() + r.sub(target).len())
                    .fold(f32::INFINITY, f32::min)
            };
            (
                q,
                if p.sub(q).len() > 0.45 && !b.intersects(p, q) {
                    p.sub(q).len() + remaining
                } else {
                    f32::INFINITY
                },
            )
        });
        corners.sort_by(|a, b| a.1.total_cmp(&b.1));
        for (q, cost) in corners {
            if cost.is_finite() && !buildings.iter().any(|other| other.intersects(p, q)) {
                return q;
            }
        }
    }
    if roof == 0. {
        return target;
    }
    if let Some(q) = side_route(p, target, buildings) {
        return q;
    }
    // Search diagonal ascents as well as side detours. Never use a vertical elevator.
    let heading = (target.z - p.z).atan2(target.x - p.x);
    for radius in [4., 2., 1.] {
        for offset in [0., 0.6, -0.6, 1.2, -1.2, 2., -2., 3.14] {
            let angle = heading + offset;
            let q = V::new(
                p.x + angle.cos() * radius,
                p.y + (roof.max(target.y) - p.y).clamp(-radius * 0.65, radius * 0.65),
                p.z + angle.sin() * radius,
            );
            if !buildings.iter().any(|other| other.intersects(p, q)) {
                return q;
            }
        }
    }
    p
}

// Visibility graph at the current flight height. Adjacent buildings can hide
// the nearest corners; search a connected sequence of clear gaps before climbing.
fn side_route(p: V, target: V, buildings: &[Building]) -> Option<V> {
    let goal = V::new(target.x, p.y, target.z);
    // A level projection is not a route to a lower goal inside a tower.
    // Returning the current position here would pin the animal above its roof.
    if goal.sub(p).len() < 0.45 || buildings.iter().any(|b| b.contains(target)) {
        return None;
    }
    let mut nodes = vec![p, goal];
    for b in buildings {
        if p.y > b.max.y + 1.05 {
            continue;
        }
        for x in [b.min.x - 1.4, b.max.x + 1.4] {
            for z in [b.min.z - 1.4, b.max.z + 1.4] {
                let q = V::new(x, p.y, z);
                if !buildings.iter().any(|b| b.contains(q)) {
                    nodes.push(q);
                }
            }
        }
    }
    let mut costs = vec![f32::INFINITY; nodes.len()];
    let mut first = vec![0; nodes.len()];
    let mut visited = vec![false; nodes.len()];
    costs[0] = 0.;
    for _ in 0..nodes.len() {
        let i = (0..nodes.len())
            .filter(|&i| !visited[i])
            .min_by(|&i, &j| costs[i].total_cmp(&costs[j]))?;
        if !costs[i].is_finite() {
            return None;
        }
        if i == 1 {
            return Some(nodes[first[i]]);
        }
        visited[i] = true;
        for j in 1..nodes.len() {
            if visited[j] {
                continue;
            }
            let cost = costs[i] + nodes[j].sub(nodes[i]).len();
            if cost < costs[j] && !buildings.iter().any(|b| b.intersects(nodes[i], nodes[j])) {
                costs[j] = cost;
                first[j] = if i == 0 { j } else { first[i] };
            }
        }
    }
    None
}

#[cfg(any(test, feature = "routing-verification"))]
mod routing_tests {
    use super::*;
    fn tower(x: f32, z: f32) -> Building {
        Building {
            min: V::new(x, 1.65, z),
            max: V::new(x + 5., 30., z + 6.),
        }
    }
    #[cfg_attr(test, test)]
    pub fn connected_side_passages_stay_below_roofs() {
        let buildings = [tower(0., -3.), tower(9., 1.), tower(18., -5.)];
        let mut p = V::new(-5., 7., 0.);
        let goal = V::new(29., 7., 0.);
        for _ in 0..24 {
            let q = side_route(p, goal, &buildings).expect("connected horizontal route");
            assert_eq!(q.y, 7.);
            assert!(!buildings.iter().any(|b| b.intersects(p, q)));
            p = q;
            if p.sub(goal).len() < 0.01 {
                return;
            }
        }
        panic!("route must reach the far side without a corner cycle");
    }
    #[cfg_attr(test, test)]
    pub fn clear_gap_does_not_trigger_a_climb() {
        let buildings = [tower(0., -9.), tower(0., 3.)];
        let p = V::new(-5., 7., 0.);
        let goal = V::new(12., 7., 0.);
        assert!(flight_waypoint(p, goal, &buildings).sub(goal).len() < 0.01);
    }
    #[cfg_attr(test, test)]
    pub fn target_inside_a_solid_has_no_side_route() {
        assert!(side_route(V::new(-5., 7., 0.), V::new(2., 7., 0.), &[tower(0., -3.)]).is_none());
        assert!(side_route(V::new(2., 32., 0.), V::new(2., 7., 0.), &[tower(0., -3.)]).is_none());
    }
    #[cfg_attr(test, test)]
    pub fn entrances_follow_a_diagonal_without_orbiting() {
        let mut water = Water::default();
        water.finish();
        for id in [1, 2] {
            for direction in [-1., 1.] {
                let mut p = water.passage_point(0, if direction < 0. { 2.4 } else { 0. }, id);
                let start = p;
                let destination = water.passage_destination(p, 0, direction < 0.);
                let mut old_direction: Option<V> = None;
                let mut total_turn: f32 = 0.;
                for _ in 0..400 {
                    let velocity = water.passage_velocity(p, destination);
                    assert!(velocity.y * direction > 0., "advance through the entrance");
                    let horizontal = V::new(velocity.x, 0., velocity.z);
                    if let Some(old) = old_direction {
                        let dot = (old.x * horizontal.x + old.z * horizontal.z)
                            / (old.len() * horizontal.len());
                        total_turn += dot.clamp(-1., 1.).acos();
                    }
                    old_direction = Some(horizontal);
                    p = p.add(velocity.mul(0.05));
                    assert!(water.through_opening(p));
                    if (p.y - start.y) * direction > 2.2 {
                        break;
                    }
                }
                assert!((p.y - start.y) * direction > 2.2, "complete the crossing");
                assert!(total_turn < 0.1, "no circular or corkscrew trajectory");
            }
        }
    }
}

#[cfg(feature = "routing-verification")]
#[no_mangle]
pub extern "C" fn verify_routes() {
    routing_tests::connected_side_passages_stay_below_roofs();
    routing_tests::clear_gap_does_not_trigger_a_climb();
    routing_tests::target_inside_a_solid_has_no_side_route();
    routing_tests::entrances_follow_a_diagonal_without_orbiting();
    let wall = Building {
        min: V::new(0., 1.65, -3.),
        max: V::new(5., 30., 3.),
    };
    assert!(wall.blocks_flight(V::new(-0.1, 7., 0.), V::new(0.1, 7., 0.)));
    assert!(!wall.blocks_flight(V::new(-0.1, 7., 0.), V::new(-0.2, 7., 0.)));
    let mut protection = Protection::new();
    let mut protected_time = 0.;
    for _ in 0..600 {
        if protection.step(0.05, true) {
            protected_time += 0.05;
        }
    }
    assert!(
        protected_time >= 2.9 && protected_time <= 3.1,
        "sustained contact must not refresh protection"
    );
    for _ in 0..21 {
        protection.step(0.05, false);
    }
    assert!(
        protection.step(0.05, true),
        "safe time rearms a new passage or accidental contact"
    );
}

fn course_drift(id: u32, t: f32, forward: V, amount: f32) -> V {
    let phase = hash(id as f32, 101.) * 20.;
    let horizontal = V::new(forward.x, 0., forward.z);
    let length = horizontal.len();
    let side = if length > 0.001 {
        V::new(-horizontal.z / length, 0., horizontal.x / length)
    } else {
        V::new(phase.cos(), 0., phase.sin())
    };
    let bend = (t * (0.85 + hash(id as f32, 13.) * 0.45) + phase).sin() * 0.75
        + (noise(t * 0.67 + phase, id as f32) - 0.5) * 0.65;
    let rise = (noise(t * 0.37 + phase, id as f32 + 67.) - 0.5) * 2.;
    side.mul(bend * amount)
        .add(V::new(0., rise * amount * 0.4, 0.))
}
fn slanted(v: V, id: u32, t: f32) -> V {
    let horizontal = (v.x * v.x + v.z * v.z).sqrt();
    // Keep climbs visibly travelling across the scene, not nearly upright.
    let minimum = v.y.abs() * 2.;
    if horizontal >= minimum || minimum < 0.0001 {
        return v;
    }
    let angle = t * 0.9 + hash(id as f32, 131.) * std::f32::consts::TAU;
    let direction = if horizontal > 0.0001 {
        V::new(v.x / horizontal, 0., v.z / horizontal)
    } else {
        V::new(angle.cos(), 0., angle.sin())
    };
    V::new(direction.x * minimum, v.y, direction.z * minimum)
}
fn guided_waypoint(c: &mut Animal, buildings: &[Building]) -> V {
    if let Some(q) = c.detour {
        if c.detour_target.sub(c.target).len() < 2. && c.p.sub(q).len() > 0.25 {
            if !buildings.iter().any(|b| b.intersects(c.p, c.target)) {
                c.detour = None;
                return c.target;
            }
            return q;
        }
    }
    let q = flight_waypoint(c.p, c.target, buildings);
    c.detour = if q.sub(c.target).len() > 0.2 {
        Some(q)
    } else {
        None
    };
    c.detour_target = c.target;
    q
}
fn nearby(cells: &Cells, p: V, size: f32, out: &mut Vec<usize>) {
    out.clear();
    let (x, y, z) = p.cell(size);
    for a in -1..=1 {
        for b in -1..=1 {
            for c in -1..=1 {
                if let Some(v) = cells.get(&(x + a, y + b, z + c)) {
                    out.extend_from_slice(v);
                }
            }
        }
    }
}

#[derive(Clone)]
struct Mood {
    state: u8,
    reason: u8,
    left: f64,
    duration: f64,
    season_t: f64,
    normal: f64,
    cooldown: f64,
    pending: u8,
    ttl: f64,
    partner: u32,
}
impl Default for Mood {
    fn default() -> Self {
        Self {
            state: 0,
            reason: 0,
            left: 0.,
            duration: 0.,
            season_t: 0.,
            normal: 0.,
            cooldown: 1.,
            pending: 0,
            ttl: 0.,
            partner: 0,
        }
    }
}
impl Mood {
    fn strength(&self) -> f32 {
        if self.state == 0 {
            return 0.;
        }
        let x = ((self.duration - self.left) / 1.2)
            .min(self.left / 0.8)
            .clamp(0., 1.);
        (x * x * (3. - 2. * x)) as f32
    }
    fn speed(&self) -> f32 {
        if self.state == 3 {
            1. - 0.5 * self.strength()
        } else {
            1.
        }
    }
    fn event(&mut self, kind: u8, reason: u8, partner: u32) {
        self.pending = kind;
        self.reason = reason;
        self.partner = partner;
        self.ttl = 4.;
        if self.state != 0 && self.state != kind {
            self.state = 0;
            self.left = 0.;
            self.cooldown = 0.;
        }
    }
    fn step(
        &mut self,
        dt: f64,
        pop: usize,
        playing: bool,
        danger: bool,
        ending: bool,
        seed: &mut u32,
    ) {
        if pop <= 5 || ending {
            self.state = 0;
            self.reason = if pop <= 5 { 7 } else { 0 };
            self.left = 0.;
            self.pending = 0;
            self.season_t += dt;
            self.normal += dt;
            return;
        }
        self.ttl -= dt;
        if self.ttl <= 0. {
            self.pending = 0;
        }
        let mut normal_dt = dt;
        if self.state != 0 {
            let used = dt.min(self.left);
            self.left -= used;
            self.season_t += used;
            normal_dt -= used;
            if self.left > 1e-9 {
                return;
            }
            self.state = 0;
            self.cooldown = 0.8 + random(seed) as f64 * 1.6;
            self.reason = 0;
        }
        self.season_t += normal_dt;
        self.normal += normal_dt;
        self.cooldown = (self.cooldown - normal_dt).max(0.);
        if self.cooldown > 0. || normal_dt <= 0. {
            return;
        }
        let kind = if self.pending > 0 {
            self.pending
        } else if playing {
            1
        } else if danger {
            4
        } else {
            0
        };
        if kind == 0 {
            return;
        }
        let duration = 6. + random(seed) as f64 * 4.;
        if self.normal + 1e-10 < (self.season_t + duration) * 0.2 {
            return;
        }
        if self.pending == 0 {
            self.reason = if playing { 1 } else { 5 };
        }
        self.pending = 0;
        self.state = kind;
        self.duration = duration;
        self.left = duration;
    }
    fn season(&mut self) {
        *self = Self::default();
    }
}

#[derive(Clone, Copy)]
struct Protection {
    left: f32,
    safe: f32,
    armed: bool,
}
impl Protection {
    fn new() -> Self {
        Self {
            left: 0.,
            safe: 0.,
            armed: true,
        }
    }
    fn step(&mut self, dt: f32, danger: bool) -> bool {
        self.left = (self.left - dt).max(0.);
        self.safe = if !danger && self.left <= 0. {
            self.safe + dt
        } else {
            0.
        };
        if self.left <= 0. && self.safe >= 1. {
            self.armed = true;
        }
        if danger && self.armed {
            self.left = 3.;
            self.armed = false;
        }
        self.left > 0.
    }
}

#[derive(Clone)]
struct Animal {
    water_station: usize,
    portal: usize,
    water_crossed: bool,
    passage_goal: Option<V>,
    id: u32,
    p: V,
    v: V,
    target: V,
    detour: Option<V>,
    detour_target: V,
    yaw: f32,
    pitch: f32,
    age: f64,
    energy: f64,
    food: f64,
    air: f64,
    activity: u8,
    phase: f64,
    recovery: f64,
    timer: f32,
    catch_wait: f32,
    prey: Option<usize>,
    seed: u32,
    kind: u8,
    home: f32,
    nutrition: u32,
    feeds: u32,
    generation: u32,
    life: u8,
    dissolve: f64,
    fade: f32,
    cloak: f32,
    protection: Protection,
    mood: Mood,
    group: Option<usize>,
    social_wait: f32,
    sociability: f32,
    last_partner: u32,
    refusals: u8,
    last_refusal: f64,
    slot: Option<usize>,
    route: usize,
    exiting: bool,
    perched: bool,
    rest_style: u8,
    demo: bool,
}
impl Animal {
    fn new(id: u32, index: usize, p: V, adult: bool, seed: u32) -> Self {
        let schedule = [1, 0, 2, 1, 0, 1, 0, 2, 1, 0];
        let kind = schedule[index % 10];
        let band = index / 10;
        let slot = index % 10;
        let home = if kind == 0 {
            (if (slot + band) % 2 == 0 { -1. } else { 1. }) * (27. + (index % 3) as f32 * 5.)
        } else if kind == 1 {
            [-6., 0., 6.][(slot + band) % 3]
        } else {
            (if (slot + band) % 2 == 0 { -1. } else { 1. }) * (14. + (index % 7) as f32)
        };
        let mut s = seed.wrapping_add(id.wrapping_mul(7919));
        let social_wait = 1. + random(&mut s) * 2.;
        let sociability = 0.35 + random(&mut s) * 0.6;
        Self {
            water_station: 0,
            portal: 0,
            water_crossed: p.y < 0.,
            passage_goal: None,
            id,
            p,
            v: if adult {
                V::new(0., 0., -2.)
            } else {
                let angle = random(&mut s) * std::f32::consts::TAU;
                V::new(
                    angle.cos() * 0.08,
                    (random(&mut s) - 0.5) * 0.06,
                    angle.sin() * 0.08,
                )
            },
            target: p,
            detour: None,
            detour_target: p,
            yaw: 0.,
            pitch: 0.,
            age: if adult { 20. } else { 0. },
            energy: 80.,
            food: 65.,
            air: 100.,
            activity: 0,
            phase: 0.,
            recovery: 0.,
            timer: 0.,
            catch_wait: 0.,
            prey: None,
            seed: s,
            kind,
            home,
            nutrition: if adult { 36 } else { 0 },
            feeds: 0,
            generation: 0,
            life: 0,
            dissolve: 0.,
            fade: 1.,
            cloak: 0.,
            protection: Protection::new(),
            mood: Mood::default(),
            group: None,
            social_wait,
            sociability,
            last_partner: 0,
            refusals: 0,
            last_refusal: -100.,
            slot: None,
            route: 0,
            exiting: false,
            perched: false,
            rest_style: 0,
            demo: false,
        }
    }
    fn alive(&self) -> bool {
        self.life == 0
    }
    fn grown(&self) -> bool {
        self.nutrition >= 36
    }
    fn can_play(&self) -> bool {
        self.alive()
            && self.grown()
            && self.activity == 0
            && self.group.is_none()
            && !self.exiting
            && self.slot.is_none()
            && self.energy > 30.
            && self.food > 40.
            && self.p.y > 3.
    }
    fn age_speed(&self) -> f32 {
        if self.age < 20. {
            (0.65 + self.age / 20. * 0.55) as f32
        } else if self.age <= 40. {
            1.2
        } else {
            (1.2 - (self.age - 40.) / 20. * 0.85).max(0.35) as f32
        }
    }
    fn state(&mut self, next: u8) {
        if next != self.activity {
            self.activity = next;
            self.phase = 0.;
            self.timer = 0.;
            self.prey = None;
            self.route = 0;
            self.detour = None;
            self.passage_goal = None;
            self.perched = false;
            if next != 2 && self.slot.is_some() {
                self.exiting = true;
            }
        }
    }
    fn size(&self) -> f32 {
        0.22 + 0.78 * smooth(self.nutrition as f32, 0., 36.)
    }
}
#[derive(Clone)]
struct Flower {
    base: V,
    p: V,
    h: f32,
    size: f32,
    phase: f32,
    seed: f32,
    rate: f32,
    amp: f32,
    delay: f32,
    closed: f32,
    cooldown: f32,
    prey: Option<usize>,
}
#[derive(Clone)]
struct Insect {
    p: V,
    target: V,
    home: usize,
    hidden: f32,
    timer: f32,
    life: f32,
    roaming: bool,
    captured: Option<usize>,
    phase: f32,
}
#[derive(Clone)]
struct Food {
    origin: V,
    p: V,
    hidden: f32,
    boost: f32,
    phase: f32,
    nutrition: f64,
}
#[derive(Clone)]
struct Leaf {
    origin: V,
    tree: usize,
    regrow: f32,
}
#[derive(Clone)]
struct Falling {
    p: V,
    v: V,
    rx: f32,
    rz: f32,
    life: f32,
    phase: f32,
    source: usize,
}
#[derive(Clone)]
struct Slot {
    p: V,
    room: u32,
    face: f32,
    rest: Vec<V>,
    exit: Vec<V>,
    owner: u32,
    style: u8,
    visits: u32,
    last: u32,
}
#[derive(Clone)]
struct Game {
    members: Vec<u32>,
    turns: Vec<u32>,
    center: V,
    age: f32,
    phase: f32,
    sender: usize,
    receiver: usize,
    ball: V,
    active: bool,
}
#[derive(Clone)]
struct Egg {
    p: V,
    v: V,
    release: f32,
    emitted: bool,
    cluster: usize,
    phase: f32,
}
#[derive(Clone)]
struct Cluster {
    p: V,
    merged: bool,
    hatch: f32,
    child: u32,
}
#[derive(Clone)]
struct Brood {
    parent: u32,
    age: f32,
    eggs: Vec<Egg>,
    clusters: Vec<Cluster>,
    demo: bool,
    year: u32,
}

struct World {
    water: Water,
    route_probe: Vec<V>,
    buildings: Vec<Building>,
    seed: u32,
    time: f64,
    season_t: f64,
    year: u32,
    season: u8,
    automatic: bool,
    mode: u8,
    rest_style: u8,
    wind: f32,
    intruder: bool,
    visitor: Option<VisitorInspection>,
    animals: Vec<Animal>,
    next_id: u32,
    flowers: Vec<Flower>,
    insects: Vec<Insect>,
    foods: Vec<Food>,
    leaves: Vec<Leaf>,
    falling: Vec<Falling>,
    tree_timers: Vec<f32>,
    slots: Vec<Slot>,
    games: Vec<Game>,
    broods: Vec<Brood>,
    decisions: Vec<[f32; 5]>,
    last_spring: u32,
    flower_cells: Cells,
    insect_cells: Cells,
    animal_cells: Cells,
    id_map: HashMap<u32, usize>,
    near: Vec<usize>,
    captures: u32,
    leaves_dropped: u32,
    nutrients: f32,
    invitations: u32,
    rejections: u32,
    arguments: u32,
    passes: u32,
    error: u32,
    input: Vec<f32>,
    out: Vec<Vec<f32>>,
}
impl World {
    fn new(seed: u32) -> Self {
        Self {
            water: Water::default(),
            route_probe: vec![],
            buildings: vec![],
            seed,
            time: 0.,
            season_t: 0.,
            year: 1,
            season: 0,
            automatic: true,
            mode: 0,
            rest_style: 0,
            wind: 3.,
            intruder: false,
            visitor: None,
            animals: vec![Animal::new(1, 0, V::new(5.8, 4.5, 0.), true, seed)],
            next_id: 2,
            flowers: vec![],
            insects: vec![],
            foods: vec![],
            leaves: vec![],
            falling: vec![],
            tree_timers: vec![],
            slots: vec![],
            games: vec![],
            broods: vec![],
            decisions: vec![],
            last_spring: 0,
            flower_cells: HashMap::new(),
            insect_cells: HashMap::new(),
            animal_cells: HashMap::new(),
            id_map: HashMap::new(),
            near: vec![],
            captures: 0,
            leaves_dropped: 0,
            nutrients: 0.,
            invitations: 0,
            rejections: 0,
            arguments: 0,
            passes: 0,
            error: 0,
            input: vec![],
            out: (0..14).map(|_| vec![]).collect(),
        }
    }
    fn configure(&mut self, kind: u32, count: usize, stride: usize) {
        if stride == 0 || count.saturating_mul(stride) > self.input.len() {
            self.error = 1;
            return;
        }
        for row in self.input[..count * stride].chunks(stride) {
            let p = V::new(row[0], row[1], row[2]);
            match kind {
                1 => {
                    if stride >= 10 {
                        self.flowers.push(Flower {
                            base: p,
                            p: p.add(V::new(0., row[3] * row[4], 0.)),
                            h: row[3],
                            size: row[4],
                            phase: row[5],
                            seed: row[6],
                            rate: row[7],
                            amp: row[8],
                            delay: row[9],
                            closed: 0.,
                            cooldown: 0.,
                            prey: None,
                        });
                    }
                }
                2 => {
                    if stride >= 4 {
                        let tree = row[3] as usize;
                        while self.tree_timers.len() <= tree {
                            self.tree_timers.push(1. + random(&mut self.seed) * 5.);
                        }
                        self.leaves.push(Leaf {
                            origin: p,
                            tree,
                            regrow: 0.,
                        });
                    }
                }
                7..=10 => {
                    self.water.configure(kind, row);
                }
                3 => self.foods.push(Food {
                    origin: p,
                    p,
                    hidden: 0.,
                    boost: 0.,
                    phase: random(&mut self.seed) * 6.,
                    nutrition: if stride > 3 { row[3] as f64 } else { 3. },
                }),
                6 => {
                    if stride >= 6 {
                        self.buildings.push(Building {
                            min: p,
                            max: V::new(row[3], row[4], row[5]),
                        });
                    }
                }
                4 => {
                    if stride >= 6 {
                        self.insects.push(Insect {
                            p,
                            target: p,
                            home: row[3] as usize,
                            roaming: row[4] > 0.,
                            phase: row[5],
                            hidden: if row[4] > 0. {
                                8. + random(&mut self.seed) * 20.
                            } else {
                                0.
                            },
                            timer: 1. + random(&mut self.seed) * 6.,
                            life: 0.,
                            captured: None,
                        });
                    }
                }
                5 => {
                    if stride >= 56 {
                        let rn = (row[4] as usize).min(8);
                        let en = (row[5] as usize).min(8);
                        let mut rest = vec![];
                        let mut exit = vec![];
                        for i in 0..rn {
                            rest.push(V::new(row[8 + i * 3], row[9 + i * 3], row[10 + i * 3]));
                        }
                        for i in 0..en {
                            exit.push(V::new(row[32 + i * 3], row[33 + i * 3], row[34 + i * 3]));
                        }
                        self.slots.push(Slot {
                            p,
                            room: row[6] as u32,
                            face: row[3],
                            rest,
                            exit,
                            owner: 0,
                            style: 0,
                            visits: 0,
                            last: 0,
                        });
                    }
                }
                _ => {}
            }
        }
    }
    fn make_brood(&mut self, parent: u32, count: usize, p: V, demo: bool) {
        let count = count.clamp(1, 3);
        let mut clusters = vec![];
        for i in 0..count {
            clusters.push(Cluster {
                p: p.add(V::new((i as f32 - (count - 1) as f32 / 2.) * 1.6, 0., 0.)),
                merged: false,
                hatch: 0.,
                child: 0,
            });
        }
        let mut eggs = vec![];
        for i in 0..24 {
            eggs.push(Egg {
                p,
                v: V::default(),
                release: 2. + i as f32 * 0.25,
                emitted: false,
                cluster: i % count,
                phase: random(&mut self.seed) * 6.,
            });
        }
        self.broods.push(Brood {
            parent,
            age: 0.,
            eggs,
            clusters,
            demo,
            year: self.year,
        });
    }
    fn spring(&mut self) {
        if self.last_spring == self.year {
            return;
        }
        self.last_spring = self.year;
        self.decisions.clear();
        let mut parents = vec![];
        for c in &self.animals {
            if !c.alive() {
                continue;
            }
            let roll = random(&mut self.seed);
            let lay = roll < 0.3;
            let count = if lay {
                let r = random(&mut self.seed);
                if r < 0.2 {
                    1
                } else if r < 0.8 {
                    2
                } else {
                    3
                }
            } else {
                0
            };
            self.decisions.push([
                c.id as f32,
                c.age as f32,
                roll,
                count as f32,
                if lay { 24. } else { 0. },
            ]);
            if lay {
                parents.push((c.id, count));
            }
        }
        let mut assigned = vec![0u32; self.water.stations.len()];
        for (id, count) in parents {
            let position = self
                .animals
                .iter()
                .find(|c| c.id == id)
                .map(|c| c.p)
                .unwrap_or_default();
            let station = self.water.choose_brood_station(position, &assigned);
            let p = self
                .water
                .brood_position(station, assigned[station] as usize);
            assigned[station] += 1;
            let portal = self.water.portal(station, id);
            if let Some(c) = self.animals.iter_mut().find(|c| c.id == id) {
                c.water_station = station;
                c.portal = portal;
            }
            self.make_brood(id, count, p, false);
        }
    }

    fn change_season(&mut self, next: u8) {
        self.season = next % 4;
        self.season_t = 0.;
        for c in &mut self.animals {
            c.mood.season();
        }
        if self.season == 0 {
            self.spring();
        }
        self.broods
            .retain(|b| b.clusters.iter().any(|c| c.child == 0) || self.year - b.year < 2);
    }
    fn reset(&mut self) {
        let seed = self.seed;
        let mut w = Self::new(seed);
        w.water = std::mem::take(&mut self.water);
        w.water.visits.fill(0);
        w.water.entries.fill(0);
        w.water.exits.fill(0);
        w.water.portal_turns.fill(0);
        w.buildings = std::mem::take(&mut self.buildings);
        w.flowers = std::mem::take(&mut self.flowers);
        for f in &mut w.flowers {
            f.cooldown = 0.;
            f.closed = 0.;
            f.prey = None;
        }
        w.insects = std::mem::take(&mut self.insects);
        for b in &mut w.insects {
            b.captured = None;
            b.hidden = if b.roaming { 12. } else { 0. };
            b.life = 0.;
        }
        w.foods = std::mem::take(&mut self.foods);
        for f in &mut w.foods {
            f.hidden = 0.;
            f.boost = 0.;
        }
        w.slots = std::mem::take(&mut self.slots);
        for s in &mut w.slots {
            s.owner = 0;
            s.visits = 0;
        }
        w.leaves = std::mem::take(&mut self.leaves);
        for l in &mut w.leaves {
            l.regrow = 0.;
        }
        w.tree_timers = vec![2.; self.tree_timers.len()];
        *self = w;
        self.spring();
    }
    fn demo_brood(&mut self, count: usize) {
        let mut assigned = vec![0u32; self.water.stations.len()];
        for b in &self.broods {
            if b.year == self.year {
                assigned[self.water.nearest_station(b.clusters[0].p)] += 1;
            }
        }
        let position = self.animals.first().map(|c| c.p).unwrap_or_default();
        let station = self.water.choose_brood_station(position, &assigned);
        let p = self
            .water
            .brood_position(station, assigned[station] as usize);
        self.make_brood(0, count, p, true);
    }
    fn command(&mut self, kind: u32, a: f32, b: f32) {
        self.error = 0;
        match kind {
            0 => self.reset(),
            1 => self.change_season(a as u8),
            2 => self.automatic = a > 0.,
            3 => self.mode = a as u8,
            4 => self.rest_style = a as u8,
            5 => self.intruder = a > 0.,
            6 => {
                if let Some(c) = self.animals.iter_mut().find(|c| c.id == a as u32) {
                    c.age = b.clamp(0., 60.) as f64;
                    c.life = if c.age >= 60. { 1 } else { 0 };
                    c.fade = 1.;
                    c.dissolve = 0.;
                }
            }
            7 => {
                if self.season != 0 {
                    self.error = 2;
                } else if a == 0. {
                    for n in [1, 2, 3] {
                        self.demo_brood(n);
                    }
                } else {
                    self.demo_brood((a as usize).clamp(1, 3));
                }
            }
            8 => {
                self.broods.retain(|b| !b.demo);
                for c in &mut self.animals {
                    if c.demo {
                        c.life = 3;
                    }
                }
            }
            9 => self.wind = a.clamp(0., 12.),
            102 => {
                // Test-only trigger: hunger changes, positions are never teleported.
                self.games.clear();
                for c in &mut self.animals {
                    c.food = 30.;
                    c.energy = 80.;
                    c.air = 100.;
                    c.group = None;
                    c.state(0);
                    c.prey = None;
                }
            }
            103 => {
                // Navigation probe only: no biological clock, hunger or position is modified.
                self.route_probe.clear();
                let start = self.water.stations[(b as usize).min(self.water.stations.len() - 1)].p;
                let end = self.water.stations[(a as usize).min(self.water.stations.len() - 1)].p;
                let mut p = start;
                self.route_probe.push(p);
                for step in 0..8000 {
                    let next = self.water.waypoint(p, end);
                    p = self.water.confine(p.add(next.sub(p).limit(0.075)));
                    if step % 20 == 0 {
                        self.route_probe.push(p);
                    }
                    if p.sub(end).len() < 0.3 {
                        break;
                    }
                }
                self.route_probe.push(p);
                self.error = if p.sub(end).len() < 0.3 { 0 } else { 4 };
            }
            104 => {
                // Read-only motion probe for deterministic regression diagnostics.
                self.route_probe.clear();
                if let Some(c) = self.animals.iter().find(|c| c.id == a as u32) {
                    self.route_probe.extend_from_slice(&[
                        c.p,
                        c.target,
                        c.v,
                        V::new(
                            c.route as f32,
                            if c.exiting { 1. } else { 0. },
                            if c.perched { 1. } else { 0. },
                        ),
                    ]);
                    if let Some(j) = c.slot {
                        self.route_probe.push(self.slots[j].p);
                    }
                }
            }
            100 | 105 => {
                let count = (a as usize).clamp(1, 20000);
                self.animals.clear();
                self.games.clear();
                self.broods.clear();
                for s in &mut self.slots {
                    s.owner = 0;
                }
                for i in 0..count {
                    let p = V::new(
                        1. + random(&mut self.seed) * 6.,
                        4. + random(&mut self.seed) * 15.,
                        -40. + random(&mut self.seed) * 80.,
                    );
                    let mut animal = Animal::new(i as u32 + 1, i, p, true, self.seed);
                    if kind == 105 {
                        animal.energy = 67. + 26. * hash(animal.id as f32, 37.) as f64;
                        animal.food = 55. + 20. * hash(animal.id as f32, 83.) as f64;
                        let area = FlightArea::from_habitat(&self.buildings, &self.water);
                        for _ in 0..32 {
                            animal.p = area.target(&mut animal);
                            if !self.buildings.iter().any(|b| b.contains(animal.p)) {
                                break;
                            }
                        }
                        if self.buildings.iter().any(|b| b.contains(animal.p)) {
                            animal.p.x = 4.;
                            animal.p.z = 0.;
                        }
                        animal.target = animal.p;
                        animal.v = V::default();
                    }
                    self.animals.push(animal);
                }
                self.next_id = count as u32 + 1;
                if kind == 105 && self.season == 0 {
                    // A real population start participates in its first spring,
                    // unlike the isolated population benchmark command.
                    self.last_spring = self.year.wrapping_sub(1);
                    self.spring();
                }
            }
            101 => {
                self.season_t = a.clamp(0., 59.999999) as f64;
            }
            _ => self.error = 3,
        }
    }
    fn step(&mut self, seconds: f64) {
        if !seconds.is_finite() || seconds <= 0. {
            return;
        }
        let mut remaining = seconds.min(10.);
        while remaining > 1e-9 {
            let dt = remaining.min(0.05).min(if self.automatic {
                (60. - self.season_t).max(1e-9)
            } else {
                0.05
            });
            self.tick(dt);
            remaining -= dt;
        }
    }
    fn tick(&mut self, dt: f64) {
        self.time += dt;
        self.environment(dt as f32);
        self.id_map.clear();
        let mut population = 0;
        for (i, c) in self.animals.iter().enumerate() {
            if c.life != 3 {
                self.id_map.insert(c.id, i);
            }
            if c.alive() {
                population += 1;
            }
        }
        self.social(dt as f32, population);
        self.move_animals(dt, population);
        self.reproduce(dt as f32);
        if self.automatic {
            self.season_t += dt;
            if self.season_t >= 60. - 1e-8 {
                let next = (self.season + 1) % 4;
                if next == 0 {
                    self.year += 1;
                }
                self.change_season(next);
            }
        }
    }
    fn environment(&mut self, dt: f32) {
        let t = self.time as f32;
        self.flower_cells.clear();
        self.insect_cells.clear();
        for (i, f) in self.flowers.iter_mut().enumerate() {
            f.p = f
                .base
                .add(V::new(0., f.h * f.size, 0.))
                .add(sway(t, f.seed, f.rate, f.amp, f.delay, f.size, 1.));
            f.cooldown = (f.cooldown - dt).max(0.);
            let age = if f.cooldown > 0. {
                3.3 - f.cooldown
            } else {
                let period = 9. + f.phase.fract() * 6.;
                (t + f.phase * 2.31).rem_euclid(period) - (period - 3.3)
            };
            f.closed = if age < 0. {
                0.
            } else if age < 0.65 {
                smooth(age, 0., 0.65)
            } else if age < 1.75 {
                1.
            } else {
                1. - smooth(age, 1.75, 3.3)
            };
            self.flower_cells.entry(f.p.cell(4.)).or_default().push(i);
            if let Some(prey) = f.prey {
                if let Some(b) = self.insects.get_mut(prey) {
                    if f.cooldown > 2.65 {
                        b.p =
                            b.p.lerp(f.p.add(V::new(0., 0.1, 0.)), 1. - (-dt * 8.).exp());
                    } else {
                        self.captures += 1;
                        b.captured = None;
                        b.hidden = 5. + random(&mut self.seed) * 8.;
                        b.p = f.p.add(V::new(
                            (random(&mut self.seed) - 0.5) * 3.,
                            1. + random(&mut self.seed),
                            (random(&mut self.seed) - 0.5) * 3.,
                        ));
                        b.target = b.p;
                        b.timer = 1. + random(&mut self.seed) * 5.;
                        f.prey = None;
                    }
                }
            }
        }
        for (i, b) in self.insects.iter_mut().enumerate() {
            if b.captured.is_some() {
                continue;
            }
            b.hidden = (b.hidden - dt).max(0.);
            if b.hidden > 0. {
                continue;
            }
            b.timer -= dt;
            if b.roaming {
                if b.life <= 0. {
                    b.life = 8. + random(&mut self.seed) * 15.;
                    b.p = V::new(
                        -4. + random(&mut self.seed) * 16.,
                        2. + random(&mut self.seed) * 12.,
                        -23. + random(&mut self.seed) * 46.,
                    );
                    b.timer = 0.;
                }
                b.life -= dt;
                if b.timer <= 0. {
                    b.target = V::new(
                        -4. + random(&mut self.seed) * 16.,
                        2. + random(&mut self.seed) * 12.,
                        -23. + random(&mut self.seed) * 46.,
                    );
                    b.timer = 2. + random(&mut self.seed) * 4.;
                }
                if b.life <= 0. {
                    b.hidden = 10. + random(&mut self.seed) * 25.;
                    continue;
                }
            } else if b.timer <= 0. {
                if let Some(f) = self.flowers.get(b.home) {
                    b.target = f.p;
                }
                b.timer = 2. + random(&mut self.seed) * 6.;
            }
            b.p = b.p.add(
                b.target
                    .sub(b.p)
                    .limit(dt * if b.roaming { 1.2 } else { 0.65 }),
            );
            nearby(&self.flower_cells, b.p, 4., &mut self.near);
            let mut best = None;
            let mut distance = f32::INFINITY;
            for &j in &self.near {
                let f = &self.flowers[j];
                let d = f.p.sub(b.p).len2();
                if f.cooldown <= 0.
                    && f.closed <= 0.15
                    && d < (0.62 * f.size).powi(2)
                    && d < distance
                {
                    best = Some(j);
                    distance = d;
                }
            }
            if let Some(j) = best {
                let f = &mut self.flowers[j];
                f.cooldown = 3.3;
                f.prey = Some(i);
                b.captured = Some(j);
            } else {
                self.insect_cells.entry(b.p.cell(4.)).or_default().push(i);
            }
        }
        for f in &mut self.foods {
            f.hidden = (f.hidden - dt).max(0.);
            f.boost = (f.boost - dt * 0.001).max(0.);
            f.p = f.origin.add(V::new(
                (t * 0.17 + f.phase).sin() * 0.2,
                (t * 0.29 + f.phase).sin() * 0.1,
                (t * 0.15 + f.phase).cos() * 0.24,
            ));
        }
        for l in &mut self.leaves {
            l.regrow = (l.regrow - dt).max(0.);
        }
        for (tree, timer) in self.tree_timers.iter_mut().enumerate() {
            *timer -= dt;
            if *timer > 0. {
                continue;
            }
            let available: Vec<usize> = self
                .leaves
                .iter()
                .enumerate()
                .filter(|(_, l)| l.tree == tree && l.regrow <= 0.)
                .map(|(i, _)| i)
                .collect();
            if !available.is_empty() {
                let source = available
                    [(random(&mut self.seed) * available.len() as f32) as usize % available.len()];
                let l = &mut self.leaves[source];
                l.regrow = 14. + random(&mut self.seed) * 10.;
                if self.falling.len() < 60 {
                    self.falling.push(Falling {
                        p: l.origin,
                        v: V::new(
                            (random(&mut self.seed) - 0.5) * 0.25,
                            -0.15,
                            (random(&mut self.seed) - 0.5) * 0.2,
                        ),
                        rx: 0.,
                        rz: 0.,
                        life: 15.,
                        phase: random(&mut self.seed) * 6.,
                        source,
                    });
                    self.leaves_dropped += 1;
                }
            }
            *timer = 2. + random(&mut self.seed) * 7.;
        }
        for l in &mut self.falling {
            l.life -= dt;
            if l.p.y > 1.72 {
                l.v.y = (l.v.y - dt * 0.28).max(-1.);
                l.p = l.p.add(l.v.mul(dt));
                l.p.x += (t * 2. + l.phase).sin() * dt * 0.06 * self.wind;
                l.rx += dt * 0.7;
                l.rz += dt * 0.9;
            } else {
                l.p.y = 1.72;
            }
        }
        self.falling.retain(|l| l.life > 0.);
    }
    fn social(&mut self, dt: f32, population: usize) {
        if population <= 5 {
            for c in &mut self.animals {
                c.group = None;
            }
            self.games.clear();
            return;
        }
        let is_inspecting = |id| {
            self.visitor
                .as_ref()
                .is_some_and(|visit| visit.includes(id))
        };
        const SOCIAL_RANGE: f32 = 6.;
        self.animal_cells.clear();
        for (i, c) in self.animals.iter().enumerate() {
            if c.can_play() && !is_inspecting(c.id) {
                self.animal_cells
                    .entry(c.p.cell(SOCIAL_RANGE))
                    .or_default()
                    .push(i);
            }
        }
        let mut events: Vec<(usize, u8, u8, u32)> = vec![];
        for (gi, g) in self.games.iter_mut().enumerate() {
            if !g.active {
                continue;
            }
            g.age += dt;
            g.phase += dt;
            let valid = g.age < 24.
                && g.members.iter().all(|id| {
                    self.id_map
                        .get(id)
                        .map(|&i| {
                            self.animals[i].alive()
                                && self.animals[i].activity == 0
                                && self.animals[i].energy > 24.
                                && self.animals[i].food > 40.
                                && !self.animals[i].exiting
                                && self.animals[i].slot.is_none()
                                && self.animals[i].cloak < 0.1
                        })
                        .unwrap_or(false)
                });
            if !valid {
                g.active = false;
                for id in &g.members {
                    if let Some(&i) = self.id_map.get(id) {
                        self.animals[i].group = None;
                        self.animals[i].social_wait = 12.;
                    }
                }
                continue;
            }
            if g.phase >= 2. {
                g.phase -= 2.;
                g.turns[g.receiver] += 1;
                g.sender = g.receiver;
                g.receiver = (g.receiver
                    + 1
                    + (random(&mut self.seed) * (g.members.len() - 1) as f32) as usize)
                    % g.members.len();
                self.passes += 1;
            }
            if g.age >= 8.
                && g.members.len() >= 3
                && *g.turns.iter().max().unwrap() >= 3
                && g.turns.contains(&0)
            {
                let a = g.turns.iter().position(|&x| x == 0).unwrap();
                let max = *g.turns.iter().max().unwrap();
                let b = g.turns.iter().position(|&x| x == max).unwrap();
                if let (Some(&ia), Some(&ib)) = (
                    self.id_map.get(&g.members[a]),
                    self.id_map.get(&g.members[b]),
                ) {
                    events.push((ia, 2, 4, g.members[b]));
                    events.push((ib, 2, 4, g.members[a]));
                    self.arguments += 1;
                }
                g.active = false;
                for id in &g.members {
                    if let Some(&i) = self.id_map.get(id) {
                        self.animals[i].group = None;
                        self.animals[i].social_wait = 12.;
                    }
                }
                continue;
            }
            let from = self.animals[*self.id_map.get(&g.members[g.sender]).unwrap()].p;
            let to = self.animals[*self.id_map.get(&g.members[g.receiver]).unwrap()].p;
            let u = ((g.phase - 0.5) / 1.5).clamp(0., 1.);
            g.ball = from.lerp(to, u).add(V::new(
                0.,
                0.08 + (u * std::f32::consts::PI).sin() * 0.6,
                -0.22,
            ));
            for (id, index) in g.members.iter().zip(0..) {
                if let Some(&i) = self.id_map.get(id) {
                    let phase = hash(*id as f32, 47.) * std::f32::consts::TAU;
                    let angle = index as f32 / g.members.len() as f32 * std::f32::consts::TAU
                        + (g.age * (0.43 + hash(*id as f32, 23.) * 0.25) + phase).sin() * 0.1;
                    let radius = 1.1 + (g.age * 0.61 + phase).sin() * 0.12;
                    let c = &mut self.animals[i];
                    let target = g.center.add(V::new(
                        angle.cos() * radius,
                        (g.age * (0.6 + hash(*id as f32, 71.) * 0.3) + phase).sin() * 0.14,
                        angle.sin() * radius,
                    ));
                    let waypoint = flight_waypoint(c.p, target, &self.buildings);
                    let step = waypoint
                        .sub(c.p)
                        .mul(1. - (-dt * 1.8 * c.mood.speed()).exp())
                        .limit(3.2 * c.age_speed() * c.mood.speed() * dt);
                    let step = slanted(
                        step.add(course_drift(
                            c.id,
                            self.time as f32,
                            waypoint.sub(c.p),
                            step.len() * 0.35,
                        )),
                        c.id,
                        self.time as f32,
                    )
                    .limit(3.2 * c.age_speed() * c.mood.speed() * dt);
                    let proposed = c.p.add(step);
                    if !self
                        .buildings
                        .iter()
                        .any(|b| !b.contains(c.p) && b.intersects(c.p, proposed))
                        && !self
                            .visitor
                            .as_ref()
                            .is_some_and(|visitor| visitor.blocks_flight(c.p, proposed, c.size()))
                    {
                        c.p = proposed;
                    }
                    c.v = V::default();
                    c.yaw = (g.center.x - c.p.x).atan2(g.center.z - c.p.z) + std::f32::consts::PI;
                    c.group = Some(gi);
                }
            }
        }
        for i in 0..self.animals.len() {
            let c = &mut self.animals[i];
            c.social_wait -= dt;
            if !c.can_play() || c.social_wait > 0. || is_inspecting(c.id) {
                continue;
            }
            c.social_wait = 2. + random(&mut c.seed) * 3.;
            let p = c.p;
            let actor_id = c.id;
            nearby(&self.animal_cells, p, SOCIAL_RANGE, &mut self.near);
            let mut closest = None;
            let mut distance = SOCIAL_RANGE * SOCIAL_RANGE;
            let offset = if self.near.is_empty() {
                0
            } else {
                (actor_id as usize + self.time as usize) % self.near.len()
            };
            for k in 0..self.near.len().min(48) {
                let j = self.near[(k + offset) % self.near.len()];
                if i == j || !self.animals[j].can_play() {
                    continue;
                }
                let d = self.animals[j].p.sub(p).len2();
                if d < distance
                    && !self
                        .buildings
                        .iter()
                        .any(|b| b.intersects(p, self.animals[j].p))
                {
                    distance = d;
                    closest = Some(j);
                }
            }
            if let Some(j) = closest {
                self.invitations += 1;
                let peer_id = self.animals[j].id;
                let willing = random(&mut self.seed) < self.animals[j].sociability;
                self.animals[j].social_wait = self.animals[j].social_wait.max(6.);
                if willing {
                    let gi = self.games.len();
                    let mut members = vec![i, j];
                    let desired = 2 + (random(&mut self.seed) * 4.) as usize;
                    // Invite nearby, available animals individually; groups never exceed five.
                    for &k in &self.near {
                        if members.len() >= desired {
                            break;
                        }
                        if members.contains(&k) {
                            continue;
                        }
                        let peer = &self.animals[k];
                        if !peer.can_play()
                            || peer.p.sub(p).len2() > SOCIAL_RANGE * SOCIAL_RANGE
                            || self.buildings.iter().any(|b| b.intersects(p, peer.p))
                        {
                            continue;
                        }
                        self.invitations += 1;
                        if random(&mut self.seed) < peer.sociability {
                            members.push(k);
                        }
                    }
                    let mut center = V::default();
                    for &k in &members {
                        center = center.add(self.animals[k].p);
                    }
                    center = center.mul(1. / members.len() as f32);
                    let area = FlightArea::from_habitat(&self.buildings, &self.water);
                    center.x = center.x.clamp(area.min_x + 1.5, area.max_x - 1.5);
                    center.z = center.z.clamp(area.min_z + 1.5, area.max_z - 1.5);
                    for b in &self.buildings {
                        if center.y < b.max.y + 0.7
                            && center.x > b.min.x - 2.
                            && center.x < b.max.x + 2.
                            && center.z > b.min.z - 2.
                            && center.z < b.max.z + 2.
                        {
                            let faces = [
                                (center.x - (b.min.x - 2.), 0),
                                ((b.max.x + 2.) - center.x, 1),
                                (center.z - (b.min.z - 2.), 2),
                                ((b.max.z + 2.) - center.z, 3),
                            ];
                            let side = faces.iter().min_by(|a, b| a.0.total_cmp(&b.0)).unwrap().1;
                            match side {
                                0 => center.x = b.min.x - 2.,
                                1 => center.x = b.max.x + 2.,
                                2 => center.z = b.min.z - 2.,
                                _ => center.z = b.max.z + 2.,
                            }
                        }
                    }
                    let ids: Vec<u32> = members.iter().map(|&k| self.animals[k].id).collect();
                    let turns = vec![0; members.len()];
                    self.games.push(Game {
                        members: ids,
                        turns,
                        center,
                        age: 0.,
                        phase: 0.,
                        sender: 0,
                        receiver: 1,
                        ball: p,
                        active: true,
                    });
                    for k in members {
                        let c = &mut self.animals[k];
                        c.group = Some(gi);
                        c.refusals = 0;
                        events.push((k, 1, 1, if k == i { peer_id } else { actor_id }));
                    }
                } else {
                    self.rejections += 1;
                    let c = &mut self.animals[i];
                    c.refusals = if self.time - c.last_refusal < 35. {
                        c.refusals.saturating_add(1)
                    } else {
                        1
                    };
                    c.last_partner = peer_id;
                    c.last_refusal = self.time;
                    if c.refusals >= 2 {
                        c.refusals = 0;
                        c.social_wait = 12.;
                        self.animals[j].social_wait = 12.;
                        self.arguments += 1;
                        events.push((i, 2, 3, peer_id));
                        events.push((j, 2, 3, actor_id));
                    } else {
                        events.push((i, 3, 2, peer_id));
                    }
                }
            }
        }
        for (i, kind, reason, peer) in events {
            if let Some(c) = self.animals.get_mut(i) {
                c.mood.event(kind, reason, peer);
            }
        }
        // Reuse dead game slots and compact their indices without changing membership.
        if self.games.len() > population * 2 + 32 {
            self.games.retain(|g| g.active);
            for (i, g) in self.games.iter().enumerate() {
                for id in &g.members {
                    if let Some(&j) = self.id_map.get(id) {
                        self.animals[j].group = Some(i);
                    }
                }
            }
        }
    }
    fn choose_slot(&mut self, index: usize) {
        if self.animals[index].slot.is_some() {
            return;
        }
        let c = &self.animals[index];
        let style = if self.rest_style == 0 {
            c.id % 3 + 1
        } else {
            self.rest_style as u32
        };
        let p = c.p;
        let mut room_state: HashMap<u32, (usize, bool)> = HashMap::new();
        for s in &self.slots {
            if s.owner != 0 {
                let entry = room_state.entry(s.room).or_insert((0, false));
                entry.0 += 1;
                entry.1 |= s.style == 1;
            }
        }
        let mut best = None;
        let mut score = f32::INFINITY;
        for (i, s) in self.slots.iter().enumerate() {
            if s.owner != 0 {
                continue;
            }
            let (occupied, solo) = room_state.get(&s.room).copied().unwrap_or((0, false));
            if solo || style == 1 && occupied > 0 {
                continue;
            }
            let mut d = s.p.sub(p).len2();
            if style == 2 && occupied > 0 {
                d *= 0.15;
            }
            if style == 3 && s.visits > 0 && s.last != c.id {
                d *= 0.4;
            }
            if d < score {
                score = d;
                best = Some(i);
            }
        }
        if let Some(j) = best {
            let c = &mut self.animals[index];
            c.slot = Some(j);
            c.rest_style = style as u8;
            let s = &mut self.slots[j];
            s.owner = c.id;
            s.style = style as u8;
            s.visits += 1;
            s.last = c.id;
        }
    }
    fn move_animals(&mut self, dt: f64, population: usize) {
        let flight = FlightArea::from_habitat(&self.buildings, &self.water);
        if let Some(visitor) = &mut self.visitor {
            visitor.select(&self.animals, &self.buildings, &flight, dt as f32);
        }
        let d = dt as f32;
        let t = self.time as f32;
        // All juvenile avoidance reads one immutable step snapshot. Updating one
        // sibling first must not make later siblings copy its newly chosen path.
        let swimmers: Vec<_> = self
            .animals
            .iter()
            .map(|c| (c.p, c.v, c.size(), c.id))
            .collect();
        let mut swim_cells: Cells = HashMap::new();
        for (i, c) in self.animals.iter().enumerate() {
            if c.alive() && c.p.y < 0.2 {
                swim_cells.entry(c.p.cell(1.6)).or_default().push(i);
            }
        }
        let food_stations: Vec<usize> = self
            .foods
            .iter()
            .map(|f| self.water.nearest_station(f.origin))
            .collect();
        let mut station_load = vec![0u32; self.water.stations.len()];
        for c in &self.animals {
            if c.alive() && c.activity == 1 {
                station_load[c.water_station.min(self.water.stations.len() - 1)] += 1;
            }
        }
        let mut prey_load = vec![0u32; self.foods.len()];
        for c in &self.animals {
            if let Some(j) = c.prey {
                prey_load[j] += 1;
            }
        }
        let laying: HashMap<u32, V> = self
            .broods
            .iter()
            .filter(|b| b.parent != 0 && b.eggs.iter().any(|e| !e.emitted) && self.season == 0)
            .map(|b| (b.parent, b.clusters[b.clusters.len() / 2].p))
            .collect();
        for i in 0..self.animals.len() {
            if self.animals[i].life == 3 {
                continue;
            }
            if self.automatic && self.animals[i].alive() {
                self.animals[i].age = (self.animals[i].age + dt / 240.).min(60.);
                if self.animals[i].age >= 60. - 1e-9 {
                    self.animals[i].life = 1;
                }
            }
            let state = self.animals[i].activity;
            if self.animals[i].alive() && self.animals[i].grown() {
                let c = &mut self.animals[i];
                if c.activity != 1 || c.p.y < 0.2 {
                    c.phase += dt;
                }
                c.recovery = (c.recovery - dt).max(0.);
                let mode = if laying.contains_key(&c.id) {
                    2
                } else if c.id == 1 {
                    self.mode
                } else {
                    0
                };
                if mode == 4 {
                    c.state(3);
                } else if mode == 1 {
                    c.state(0);
                } else if mode == 3 {
                    c.state(2);
                } else if mode == 2 {
                    if c.recovery > 0. {
                        c.state(0);
                    } else if c.air < 25. || c.activity == 1 && c.phase > 18. {
                        c.state(0);
                        c.recovery = 10.;
                    } else {
                        c.state(1);
                    }
                } else {
                    if c.activity == 3 {
                        c.state(0);
                    }
                    if c.activity == 0
                        && (c.energy < 24. || c.food < 40. && c.recovery <= 0. && c.p.y >= 2.4)
                    {
                        c.state(if c.energy < 24. { 2 } else { 1 });
                    }
                    if c.activity == 2 && c.energy > 92. {
                        c.state(if c.food < 55. { 1 } else { 0 });
                    }
                    if c.activity == 1 && (c.air < 25. || c.phase > 18.) {
                        c.state(0);
                        c.recovery = 10.;
                    }
                }
                match c.activity {
                    2 => {
                        c.energy += dt * if c.perched { 3. } else { -0.25 };
                        c.food -= dt * 0.08;
                        c.air += dt * 20.;
                    }
                    1 => {
                        c.energy -= dt * 0.85;
                        c.air += dt * if c.p.y < 0. { -4. } else { 14. };
                        c.food -= dt * 0.12;
                    }
                    3 => {}
                    _ => {
                        c.energy -= dt * (0.42 + self.wind as f64 * 0.025);
                        c.food -= dt * 0.22;
                        c.air += dt * 14.;
                    }
                }
                c.energy = c.energy.clamp(0., 100.);
                c.food = c.food.clamp(0., 100.);
                c.air = c.air.clamp(0., 100.);
            }
            if state == 1 && self.animals[i].activity != 1 && self.animals[i].p.y < 2.4 {
                let station = self.water.nearest_station(self.animals[i].p);
                let portal = self.water.portal(station, self.animals[i].id);
                self.animals[i].portal = portal;
            }
            if self.animals[i].activity == 1 && state != 1 {
                let c = &self.animals[i];
                let station = if let Some(target) = laying.get(&c.id) {
                    self.water.nearest_station(*target)
                } else if c.life != 0 {
                    self.water.nearest_station(c.p)
                } else {
                    self.water.choose_station(c.p, &station_load)
                };
                station_load[station] += 1;
                let portal = self.water.claim_portal(station);
                let c = &mut self.animals[i];
                c.water_station = station;
                c.portal = portal;
            }
            if self.animals[i].activity == 2 && self.animals[i].slot.is_none() {
                self.choose_slot(i);
            }
            let c = &mut self.animals[i];
            let old = c.p;
            c.timer -= d;
            c.catch_wait = (c.catch_wait - d).max(0.);
            if c.life == 1 {
                c.state(1);
                if c.p.y < -0.3 {
                    c.life = 2;
                    c.dissolve = 0.;
                }
            }
            if c.life == 2 {
                c.dissolve = (c.dissolve + dt).min(20.);
                c.fade = (1. - c.dissolve / 20.) as f32;
                self.nutrients += d * 1.2;
                let mut nearest: Vec<(usize, f32)> = self
                    .foods
                    .iter()
                    .enumerate()
                    .map(|(j, f)| (j, f.p.sub(c.p).len2()))
                    .collect();
                nearest.sort_unstable_by(|a, b| a.1.total_cmp(&b.1));
                for (j, _) in nearest.into_iter().take(12) {
                    self.foods[j].boost = (self.foods[j].boost + d * 0.144).min(0.8);
                    self.foods[j].hidden = (self.foods[j].hidden - d * 2.4).max(0.);
                }
                if c.dissolve >= 20. {
                    c.life = 3;
                    if let Some(j) = c.slot {
                        self.slots[j].owner = 0;
                        c.slot = None;
                    }
                }
                continue;
            }
            let inspection = self
                .visitor
                .as_mut()
                .and_then(|visitor| visitor.step(c, &self.buildings, d));
            if inspection.is_none() && !c.grown() {
                let station = self.water.nearest_station(c.p);
                let phase = hash(c.id as f32, 43.) * std::f32::consts::TAU;
                if c.timer <= 0.
                    || c.prey
                        .map(|j| {
                            self.foods[j].hidden > 0.
                                || food_stations[j] != station
                                || self.foods[j].p.sub(c.p).len() > 6.
                        })
                        .unwrap_or(false)
                {
                    if let Some(j) = c.prey {
                        prey_load[j] = prey_load[j].saturating_sub(1);
                    }
                    c.prey = None;
                    let mut best = f32::INFINITY;
                    for (j, f) in self.foods.iter().enumerate() {
                        let distance = f.p.sub(c.p).len();
                        if f.hidden > 0. || food_stations[j] != station || distance > 6. {
                            continue;
                        }
                        // A claimed morsel is approached by one juvenile; others
                        // explore until another target is free instead of orbiting
                        // the same point and preventing anyone from reaching it.
                        if prey_load[j] > 0 {
                            continue;
                        }
                        let score = distance
                            + prey_load[j] as f32 * 1.25
                            + hash(c.id as f32, j as f32 + 19.) * 0.65;
                        if score < best {
                            best = score;
                            c.prey = Some(j);
                        }
                    }
                    c.timer = 1.1 + random(&mut c.seed) * 3.2;
                    if let Some(j) = c.prey {
                        prey_load[j] += 1;
                    } else {
                        let s = &self.water.stations[station];
                        c.target = V::new(
                            s.p.x + (random(&mut c.seed) * 2. - 1.) * (s.half_x - 0.8),
                            -0.65 - random(&mut c.seed) * 2.5,
                            s.p.z + (random(&mut c.seed) * 2. - 1.) * (s.half_z - 0.8),
                        );
                    }
                }
                if let Some(j) = c.prey {
                    let food = self.foods[j].p;
                    let radius = 0.04 + c.size() * 0.04;
                    c.target = food.add(V::new(
                        phase.cos() * radius,
                        (phase * 1.7).sin() * radius * 0.6,
                        phase.sin() * radius,
                    ));
                    if food.sub(c.p).len() < 0.11 + c.size() * 0.16 && c.catch_wait <= 0. {
                        self.foods[j].hidden = 12.;
                        c.nutrition += 1;
                        c.feeds += 1;
                        c.mood.event(1, 6, 0);
                        c.catch_wait = 0.9;
                        prey_load[j] = prey_load[j].saturating_sub(1);
                        c.prey = None;
                        c.timer = 0.;
                    }
                } else if c.p.sub(c.target).len() < 0.3 {
                    c.timer = 0.;
                }
                let base_speed = if self.season == 3 {
                    0.12
                } else {
                    0.32 + c.nutrition as f32 * 0.009
                };
                let speed = base_speed
                    * (0.82 + hash(c.id as f32, 97.) * 0.36)
                    * (1. + 0.14 * (t * (0.55 + hash(c.id as f32, 73.) * 0.4) + phase).sin());
                let mut separation = V::default();
                nearby(&swim_cells, c.p, 1.6, &mut self.near);
                for &j in &self.near {
                    if j == i {
                        continue;
                    }
                    let (p, v, size, id) = swimmers[j];
                    let delta = c.p.sub(p);
                    let distance = delta.len();
                    let personal = 0.38 * (c.size() + size) + 0.22;
                    if distance > personal * 1.6 {
                        continue;
                    }
                    let away = if distance > 0.0001 {
                        delta.mul(1. / distance)
                    } else {
                        let angle =
                            hash(c.id.min(id) as f32, c.id.max(id) as f32) * std::f32::consts::TAU;
                        V::new(angle.cos(), 0.25, angle.sin()).mul(if c.id < id { 1. } else { -1. })
                    };
                    let predicted = delta.add(c.v.sub(v).mul(0.7)).len();
                    let pressure = ((personal * 1.6 - distance) / (personal * 1.6)).max(0.)
                        + ((personal - predicted) / personal).max(0.) * 1.5
                        + ((personal - distance) / personal).max(0.) * 2.;
                    separation = separation.add(away.mul(pressure));
                }
                let aim = self.water.waypoint(c.p, c.target).sub(c.p);
                let desired = aim
                    .limit(speed * c.mood.speed())
                    .add(course_drift(
                        c.id,
                        t,
                        aim,
                        speed * 0.3 * smooth(aim.len(), 0.2, 2.),
                    ))
                    .add(separation.limit(2.).mul(0.6))
                    .limit(speed * 1.8);
                c.v = c.v.lerp(
                    desired,
                    1. - (-d * (2.3 + hash(c.id as f32, 31.) * 1.2)).exp(),
                );
                c.p = c.p.add(c.v.mul(d));
                c.p = self.water.confine(c.p);
                c.p.y = c.p.y.clamp(-3.55, -0.4);
            } else if inspection.is_none() && c.group.is_none() {
                if c.activity == 3 {
                    c.target = V::new(0., 3., 0.);
                    c.p = c.p.lerp(c.target, 1. - (-d * 4.).exp());
                    c.v = c.v.mul((-d * 4.).exp());
                } else {
                    if c.exiting {
                        if let Some(j) = c.slot {
                            let s = &self.slots[j];
                            if c.route < s.exit.len() {
                                c.target = s.exit[c.route];
                                if c.p.sub(c.target).len() < 0.28 {
                                    c.route += 1;
                                    if c.route < s.exit.len() {
                                        c.target = s.exit[c.route];
                                    }
                                }
                            } else {
                                self.slots[j].owner = 0;
                                c.slot = None;
                                c.exiting = false;
                                c.route = 0;
                            }
                        } else {
                            c.exiting = false;
                        }
                    } else if c.activity == 2 {
                        if c.p.y < 2.4 && c.route == 0 && !c.perched {
                            c.target = self.water.exit_target(c.p, c.portal, c.id);
                        } else if let Some(j) = c.slot {
                            let s = &self.slots[j];
                            if !s.rest.is_empty() {
                                c.target = s.rest[c.route.min(s.rest.len() - 1)];
                                if c.p.sub(c.target).len() < 0.28 && c.route < s.rest.len() - 1 {
                                    c.route += 1;
                                    c.target = s.rest[c.route];
                                }
                            }
                            c.perched = c.p.sub(s.p).len() < 0.18;
                            if c.perched {
                                c.yaw = -s.face * std::f32::consts::PI / 2.;
                            }
                        } else {
                            c.target = V::new(-7.4, 7.88, 0.);
                        }
                    } else if c.activity == 1 {
                        if let Some(&nest) = laying.get(&c.id) {
                            c.target = self.water.entry_target(c.p, c.portal, nest, c.id);
                        } else {
                            if c.prey
                                .map(|j| {
                                    self.foods[j].hidden > 0. || food_stations[j] != c.water_station
                                })
                                .unwrap_or(true)
                                || c.timer <= 0.
                            {
                                if let Some(j) = c.prey {
                                    prey_load[j] = prey_load[j].saturating_sub(1);
                                }
                                c.prey = None;
                                let mut best = f32::INFINITY;
                                for (j, f) in self.foods.iter().enumerate() {
                                    if f.hidden > 0. || food_stations[j] != c.water_station {
                                        continue;
                                    }
                                    let score = f.p.sub(c.p).len2() + prey_load[j] as f32 * 16.;
                                    if score < best {
                                        best = score;
                                        c.prey = Some(j);
                                    }
                                }
                                if let Some(j) = c.prey {
                                    prey_load[j] += 1;
                                }
                                c.timer = 2.5 + random(&mut c.seed) * 3.;
                            }
                            let destination =
                                c.prey.map(|j| self.foods[j].p).unwrap_or_else(|| {
                                    self.water.brood_position(c.water_station, c.id as usize)
                                });
                            c.target = self.water.entry_target(c.p, c.portal, destination, c.id);
                            if c.p.y < 0. {
                                if let Some(j) = c.prey {
                                    if c.p.sub(self.foods[j].p).len() < 0.3 && c.catch_wait <= 0. {
                                        c.food = (c.food + self.foods[j].nutrition).min(100.);
                                        c.feeds += 1;
                                        c.mood.event(1, 6, 0);
                                        self.foods[j].hidden = 5. + random(&mut c.seed) * 7.;
                                        c.catch_wait = 1.3;
                                        c.prey = None;
                                        c.timer = 0.;
                                    }
                                }
                            }
                        }
                    } else if c.p.y < 2.4 {
                        if !c.water_crossed {
                            let station = self.water.nearest_station(c.p);
                            c.water_station = station;
                            c.portal = self.water.portal(station, c.id);
                        }
                        c.target = self.water.exit_target(c.p, c.portal, c.id);
                        c.timer = 0.;
                    } else if c.timer <= 0. || c.p.sub(c.target).len() < 1. {
                        for _ in 0..12 {
                            c.target = flight.target(c);
                            if c.kind == 1 && self.water.stations.len() > 1 {
                                let station =
                                    &self.water.stations[c.id as usize % self.water.stations.len()];
                                c.target.x = station.p.x + (random(&mut c.seed) - 0.5) * 10.;
                                c.target.z = station.p.z + (random(&mut c.seed) - 0.5) * 10.;
                            }
                            if !self.buildings.iter().any(|b| b.contains(c.target)) {
                                break;
                            }
                        }
                        if self.buildings.iter().any(|b| b.contains(c.target)) {
                            c.target.y = self
                                .buildings
                                .iter()
                                .filter(|b| b.contains(c.target))
                                .map(|b| b.max.y + 1.2)
                                .fold(c.target.y, f32::max);
                        }
                        c.timer = 4. + random(&mut c.seed) * 5.;
                    }
                    let waypoint = if c.p.y > 2.4
                        && (c.activity <= 1 || c.activity == 2 && c.route == 0 && !c.perched)
                        && !c.exiting
                    {
                        guided_waypoint(c, &self.buildings)
                    } else {
                        c.target
                    };
                    let delta = waypoint.sub(c.p);
                    let diving = c.activity == 1 && c.p.y < 0.1;
                    let phase = hash(c.id as f32, 83.) * std::f32::consts::TAU;
                    let mut speed = if diving {
                        1.25
                    } else {
                        2.5 + (t * 0.61 + phase).sin() * 0.35
                            + (t * 0.193 + phase * 1.7).sin() * 0.25
                    };
                    if c.activity == 2 {
                        speed = (delta.len() * 1.6).min(3.);
                    }
                    speed *= c.age_speed() * if c.alive() { c.mood.speed() } else { 1. };
                    let mut desired = delta.limit(1.).mul(speed);
                    if c.activity <= 1 && !diving {
                        let clearance = smooth(c.p.y, 2.4, 4.5) * smooth(delta.len(), 0.6, 4.);
                        desired = desired.add(course_drift(
                            c.id,
                            t,
                            delta,
                            speed * 0.85 * clearance * (1. + self.wind * 0.025),
                        ));
                    } else if diving && c.alive() {
                        desired = desired.add(course_drift(
                            c.id,
                            t,
                            delta,
                            speed * 0.28 * smooth(delta.len(), 0.4, 2.),
                        ));
                    }
                    if c.alive() && c.p.y > 3. && !c.exiting && c.slot.is_none() {
                        nearby(&self.flower_cells, c.p, 4., &mut self.near);
                        let mut escape = V::default();
                        for &j in &self.near {
                            let f = &self.flowers[j];
                            let delta = c.p.sub(f.p);
                            let radius = 0.65 * f.size + 0.4 * c.size() + 2.;
                            let distance = delta.len();
                            if distance < radius {
                                let horizontal = V::new(delta.x, 0., delta.z);
                                let away = if horizontal.len2() > 0.0001 {
                                    horizontal.mul(1. / horizontal.len())
                                } else {
                                    V::new(phase.cos(), 0., phase.sin())
                                };
                                escape = escape.add(away.mul((1. - distance / radius) * 4.));
                            }
                        }
                        if escape.len2() > 0.01 {
                            // Leave the mouth instead of treating invisibility as
                            // permission to loiter. Final swept collision checks
                            // still arbitrate this steering at walls and floors.
                            desired = desired.mul(0.25).add(escape.mul(speed)).limit(speed);
                            c.timer = 0.;
                        }
                    }
                    // Follow the diagonal entrance without free-flight orbiting.
                    let in_passage = c.p.y > -0.65
                        && c.p.y < 2.6
                        && self.water.through_opening(c.p)
                        && !c.exiting
                        && (c.activity <= 1 || c.activity == 2 && c.route == 0 && !c.perched);
                    if in_passage {
                        let descending = c.activity == 1;
                        if c.passage_goal
                            .map(|goal| (goal.y < 0.) != descending)
                            .unwrap_or(true)
                        {
                            c.passage_goal =
                                Some(self.water.passage_destination(c.p, c.portal, descending));
                        }
                        desired = self.water.passage_velocity(c.p, c.passage_goal.unwrap());
                    } else {
                        c.passage_goal = None;
                    }
                    if !in_passage
                        && (c.activity <= 1 || c.activity == 2 && c.route == 0 && !c.perched)
                    {
                        desired = slanted(desired, c.id, t);
                    }
                    desired = desired.limit(speed);
                    c.v =
                        c.v.add(desired.sub(c.v).limit(if diving { 2. } else { 2.8 }).mul(d));
                    if in_passage {
                        c.v = desired.limit(speed);
                    }
                    if !in_passage
                        && (c.activity <= 1 || c.activity == 2 && c.route == 0 && !c.perched)
                    {
                        c.v = slanted(c.v, c.id, t).limit(speed);
                    }
                    c.p = c.p.add(c.v.mul(d));
                    if c.exiting || c.activity == 2 && c.route > 0 {
                        if let Some(j) = c.slot {
                            if c.route
                                < if c.exiting {
                                    self.slots[j].exit.len()
                                } else {
                                    self.slots[j].rest.len()
                                }
                            {
                                // Follow each doorway/bed segment without carrying
                                // flight momentum past a corner or through a floor.
                                let step = c
                                    .target
                                    .sub(old)
                                    .mul(1. - (-d * 3.).exp())
                                    .limit(3. * c.age_speed() * c.mood.speed() * d);
                                c.p = old.add(step);
                                c.v = c.p.sub(old).mul(1. / d);
                            }
                        }
                    }
                    if c.p.y < 0.3 {
                        c.p = self.water.confine(c.p);
                    } else if c.p.y < 2.4
                        && !self.water.through_opening(c.p)
                        && !(c.slot.is_some() && (c.exiting || c.activity == 2 && c.route > 0))
                    {
                        // Reflect into the opening with a diagonal step; never erase lateral motion.
                        c.p = old;
                        let goal = c.passage_goal.unwrap_or_else(|| {
                            self.water
                                .passage_destination(old, c.portal, c.activity == 1)
                        });
                        let v = self.water.passage_velocity(old, goal);
                        if old.y <= 0.3 && !self.water.through_opening(old) {
                            // Align laterally below the slab before entering the shaft.
                            // Rolling back this safe underwater motion deadlocks at the rim.
                            let mut candidate = old.add(v.limit(3.).mul(d));
                            candidate.y = old.y;
                            c.p = self.water.confine(candidate);
                            c.v = c.p.sub(old).mul(1. / d);
                        }
                        for scale in [1., 0.5, 0.25] {
                            let candidate = old.add(v.limit(0.9).mul(d * scale));
                            if self.water.through_opening(candidate) {
                                c.p = candidate;
                                c.v = candidate.sub(old).mul(1. / d);
                                break;
                            }
                        }
                    }

                    if c.activity == 0 && !c.exiting && c.p.y >= 2.4 {
                        // Reflect the step inward: clamping deletes horizontal motion at edges.
                        if c.p.x < flight.min_x {
                            c.p.x = 2. * flight.min_x - c.p.x;
                            c.v.x = c.v.x.abs();
                        }
                        if c.p.x > flight.max_x {
                            c.p.x = 2. * flight.max_x - c.p.x;
                            c.v.x = -c.v.x.abs();
                        }
                        if c.p.z < flight.min_z {
                            c.p.z = 2. * flight.min_z - c.p.z;
                            c.v.z = c.v.z.abs();
                        }
                        if c.p.z > flight.max_z {
                            c.p.z = 2. * flight.max_z - c.p.z;
                            c.v.z = -c.v.z.abs();
                        }
                    }
                    if (c.activity <= 1 || c.activity == 2 && c.route == 0 && !c.perched)
                        && !c.exiting
                        && !in_passage
                    {
                        // Boundary reflection and entrance confinement can cancel
                        // lateral displacement after steering. Limit the actual step.
                        let delta = c.p.sub(old);
                        let rise = (delta.x * delta.x + delta.z * delta.z).sqrt() * 0.5;
                        c.p.y = old.y + delta.y.clamp(-rise, rise);
                    }
                    c.p.y = c.p.y.max(-3.2);
                    if let Some(j) = c.slot {
                        // Arrival inertia must not carry a resting animal below
                        // its bed/floor before it can register as perched.
                        if (c.exiting || c.activity == 2 && c.route > 0)
                            && c.p.y < self.slots[j].p.y
                            && old.y >= self.slots[j].p.y
                        {
                            c.p.y = self.slots[j].p.y;
                            c.v.y = c.v.y.max(0.);
                        }
                    }
                }
            }
            let creature_size = c.size();
            let blocks_visitor = |position| {
                self.visitor
                    .as_ref()
                    .is_some_and(|visitor| visitor.blocks_flight(old, position, creature_size))
            };
            let checks_buildings = c.p.y > 2.4
                && (c.activity <= 1 || c.activity == 2 && c.route == 0 && !c.perched)
                && !c.exiting;
            let blocked = |position| {
                blocks_visitor(position)
                    || (checks_buildings
                        && self
                            .buildings
                            .iter()
                            .any(|b| b.blocks_flight(old, position)))
            };
            if blocked(c.p) {
                // Sweep full diagonal alternatives, including tangent motion along a facade.
                // Every candidate is checked against every solid before committing the step.
                let step = c.p.sub(old);
                c.p = old;
                let length = step.len();
                let heading = step.z.atan2(step.x);
                let mut best = f32::NEG_INFINITY;
                for offset in [
                    0., 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.57, -1.57, 2.2, -2.2, 3.14,
                ] {
                    for slope in [1., 0.] {
                        let angle = heading + offset;
                        let horizontal = (step.x * step.x + step.z * step.z)
                            .sqrt()
                            .max(length * 0.55);
                        let movement = V::new(
                            angle.cos() * horizontal,
                            (step.y * slope).clamp(-horizontal * 0.5, horizontal * 0.5),
                            angle.sin() * horizontal,
                        )
                        .limit(length);
                        let candidate = old.add(movement);
                        if !blocked(candidate) {
                            let score =
                                movement.x * step.x + movement.y * step.y + movement.z * step.z;
                            if score > best {
                                best = score;
                                c.p = candidate;
                            }
                        }
                    }
                }
                c.v = c.p.sub(old).mul(1. / d);
            }

            if !c.water_crossed && c.p.y < -0.35 {
                c.water_crossed = true;
                let station = c.water_station.min(self.water.entries.len() - 1);
                self.water.entries[station] += 1;
            }
            if c.water_crossed && c.p.y > 2.4 {
                c.water_crossed = false;
                let station =
                    self.water.portals[c.portal.min(self.water.portals.len() - 1)].station;
                self.water.exits[station] += 1;
            }
            if let Some(center) = inspection {
                face_visitor(c, center);
            } else {
                let velocity = c.p.sub(old);
                if velocity.len2() > 0.000001 {
                    c.yaw = velocity.x.atan2(velocity.z) + std::f32::consts::PI;
                    c.pitch = (velocity.y / velocity.len()).clamp(-1., 1.).asin();
                }
            }
            let mut danger = self.intruder && c.id == 1;
            nearby(&self.flower_cells, c.p, 4., &mut self.near);
            for &j in &self.near {
                let f = &self.flowers[j];
                let r = 0.65 * f.size;
                let dx = (c.p.x - f.p.x).abs() - (r + 0.285 * c.size());
                let dy = (c.p.y - f.p.y).abs() - (r + 0.25 * c.size());
                let dz = (c.p.z - f.p.z).abs() - (r + 0.38 * c.size());
                if V::new(dx.max(0.), dy.max(0.), dz.max(0.)).len() <= 0.03 {
                    danger = true;
                    break;
                }
            }
            if !danger {
                nearby(&self.insect_cells, c.p, 4., &mut self.near);
                for &j in &self.near {
                    let b = &self.insects[j];
                    let dx = (c.p.x - b.p.x).abs() - (0.08 + 0.285 * c.size());
                    let dy = (c.p.y - b.p.y).abs() - (0.04 + 0.25 * c.size());
                    let dz = (c.p.z - b.p.z).abs() - (0.08 + 0.38 * c.size());
                    if V::new(dx.max(0.), dy.max(0.), dz.max(0.)).len() <= 0.02 {
                        danger = true;
                        break;
                    }
                }
            }
            let passage = c.p.y > -0.65
                && c.p.y < 2.6
                && self.water.through_opening(c.p)
                && (c.activity == 1 || c.water_crossed || c.passage_goal.is_some());
            let protecting = c.alive() && c.protection.step(d, danger || passage);
            let cloak_target = if protecting { 1. } else { 0. };
            c.cloak += (cloak_target - c.cloak) * (1. - (-d * 5.).exp());
            c.mood.step(
                dt,
                population,
                c.group.is_some(),
                danger,
                c.life != 0 || c.activity == 3,
                &mut c.seed,
            );
            if state == 2 && c.activity != 2 && c.slot.is_none() {
                c.perched = false;
            }
        }
    }
    fn reproduce(&mut self, dt: f32) {
        let mut born = vec![];
        for b in &mut self.broods {
            let parent = b
                .parent
                .checked_sub(1)
                .and_then(|_| self.id_map.get(&b.parent))
                .map(|&i| &self.animals[i]);
            let parent_p = parent.map(|c| c.p);
            if b.parent == 0
                || b.eggs.iter().all(|e| e.emitted)
                || parent_p
                    .map(|p| {
                        p.y < -0.3
                            && p.sub(b.clusters[b.clusters.len() / 2].p).len() < 3.5
                            && self.season == 0
                    })
                    .unwrap_or(false)
            {
                b.age += dt;
            }
            for e in &mut b.eggs {
                if b.age < e.release {
                    continue;
                }
                if !e.emitted {
                    e.emitted = true;
                    e.p = parent_p
                        .unwrap_or(b.clusters[e.cluster].p)
                        .add(V::new(0., -0.18, -0.08));
                }
                if !b.clusters[e.cluster].merged {
                    let target = b.clusters[e.cluster].p;
                    let convergence = smooth(b.age, 10., 22.);
                    let delta = target.sub(e.p);
                    let swirl = V::new(
                        -delta.z,
                        (self.time as f32 * 0.6 + e.phase).sin() * 0.12,
                        delta.x,
                    )
                    .mul(0.10 * (1. - convergence));
                    let desired = delta.mul(0.06 + convergence * 0.75).add(swirl).limit(0.65);
                    e.v = e.v.lerp(desired, 1. - (-dt * 3.).exp());
                    e.p = e.p.add(e.v.mul(dt));
                }
            }
            for (index, cluster) in b.clusters.iter_mut().enumerate() {
                if !cluster.merged
                    && b.age > 12.
                    && b.eggs
                        .iter()
                        .filter(|e| e.cluster == index)
                        .all(|e| e.emitted && e.p.sub(cluster.p).len() < 0.16)
                {
                    cluster.merged = true;
                }
                if cluster.merged && self.season == 1 && cluster.hatch < 7. {
                    cluster.hatch += dt;
                }
                if cluster.hatch >= 4. && cluster.child == 0 {
                    let id = self.next_id;
                    self.next_id += 1;
                    cluster.child = id;
                    born.push((id, cluster.p, b.demo, b.parent));
                }
            }
        }
        for (id, p, demo, parent) in born {
            let mut c = Animal::new(id, (id - 1) as usize, p, false, self.seed);
            c.demo = demo;
            c.generation = self
                .id_map
                .get(&parent)
                .map(|&i| self.animals[i].generation + 1)
                .unwrap_or(1);
            c.water_station = self.water.nearest_station(c.p);
            c.portal = self.water.portal(c.water_station, c.id);
            self.animals.push(c);
        }
    }
    fn pack(&mut self) {
        for o in &mut self.out {
            o.clear();
        }
        let mut alive = 0;
        let mut grown = 0;
        let mut moods = [0u32; 6];
        let mut kinds = [0u32; 3];
        for c in &self.animals {
            if c.life == 3 {
                continue;
            }
            if c.alive() {
                alive += 1;
            }
            if c.grown() {
                grown += 1;
            }
            moods[c.mood.state as usize] += 1;
            kinds[c.kind as usize] += 1;
            self.out[0].extend_from_slice(&[
                c.id as f32,
                c.p.x,
                c.p.y,
                c.p.z,
                c.yaw,
                c.pitch,
                c.age as f32,
                c.energy as f32,
                c.food as f32,
                c.air as f32,
                c.activity as f32,
                c.mood.state as f32,
                c.mood.strength(),
                c.cloak,
                c.size(),
                c.kind as f32,
                c.home,
                c.life as f32,
                c.fade,
                c.mood.season_t as f32,
                c.mood.normal as f32,
                c.mood.reason as f32,
                c.group.map(|g| (g + 1) as f32).unwrap_or(0.),
                c.feeds as f32,
                c.generation as f32,
                c.nutrition as f32,
                if c.demo { 1. } else { 0. },
                c.slot.map(|s| s as f32).unwrap_or(-1.),
                c.mood.partner as f32,
                c.seed as f32,
                c.water_station as f32,
                c.portal as f32,
            ]);
        }
        for p in &self.route_probe {
            p.put(&mut self.out[12]);
        }
        if let Some(visitor) = &self.visitor {
            visitor.write_snapshot(&mut self.out[13]);
        }
        for (i, station) in self.water.stations.iter().enumerate() {
            let available = self
                .foods
                .iter()
                .filter(|f| f.hidden <= 0. && self.water.nearest_station(f.origin) == i)
                .count();
            let underwater = self
                .animals
                .iter()
                .filter(|c| c.alive() && c.p.y < 0.2 && self.water.nearest_station(c.p) == i)
                .count();
            let incoming = self
                .animals
                .iter()
                .filter(|c| c.alive() && c.activity == 1 && c.p.y >= 0.2 && c.water_station == i)
                .count();
            let broods = self
                .broods
                .iter()
                .filter(|b| self.water.nearest_station(b.clusters[0].p) == i)
                .count();
            self.out[11].extend_from_slice(&[
                i as f32,
                station.p.x,
                station.p.z,
                available as f32,
                underwater as f32,
                incoming as f32,
                broods as f32,
                self.water.entries[i] as f32,
                self.water.exits[i] as f32,
            ]);
        }
        for f in &self.flowers {
            f.p.put(&mut self.out[1]);
            self.out[1].extend_from_slice(&[
                f.closed,
                f.cooldown,
                if f.cooldown > 0. { 1. } else { 0. },
                f.prey.map(|i| (i + 1) as f32).unwrap_or(0.),
                f.size,
            ]);
        }
        for b in &self.insects {
            b.p.put(&mut self.out[2]);
            self.out[2].extend_from_slice(&[if b.hidden <= 0. { 1. } else { 0. }, b.phase]);
        }
        for f in &self.foods {
            f.p.put(&mut self.out[3]);
            self.out[3].extend_from_slice(&[
                if f.hidden <= 0. { 1. } else { 0. },
                (1. + (self.time as f32 * 1.3 + f.phase).sin() * 0.08) * (1. + f.boost),
            ]);
        }
        for l in &self.falling {
            l.p.put(&mut self.out[4]);
            self.out[4].extend_from_slice(&[l.rx, l.rz, 0.48, l.life, l.source as f32]);
        }
        for b in &self.broods {
            for e in &b.eggs {
                let cluster = &b.clusters[e.cluster];
                if !e.emitted || cluster.hatch >= 3. {
                    continue;
                }
                let scale = if cluster.merged {
                    (1. - cluster.hatch / 3.).max(0.)
                } else {
                    1.
                };
                e.p.put(&mut self.out[5]);
                self.out[5].extend_from_slice(&[0.047 * scale, 0., b.clusters.len() as f32, 1.]);
            }
            for cluster in &b.clusters {
                if cluster.merged && cluster.hatch < 7. {
                    cluster.p.put(&mut self.out[5]);
                    self.out[5].extend_from_slice(&[
                        0.25,
                        1.,
                        b.clusters.len() as f32,
                        if cluster.hatch == 0. { 0.24 } else { 0.5 },
                    ]);
                }
            }
        }
        for (i, g) in self.games.iter().enumerate() {
            if !g.active {
                continue;
            }
            g.ball.put(&mut self.out[6]);
            self.out[6].extend_from_slice(&[(g.age / 0.8).min(1.), i as f32]);
        }
        let occupied = self.slots.iter().filter(|s| s.owner != 0).count();
        let creature_count = self.out[0].len() / 32;
        let egg_count = self.out[5].len() / 7;
        self.out[7].extend_from_slice(&[
            self.time as f32,
            self.year as f32,
            self.season as f32,
            self.season_t as f32,
            alive as f32,
            grown as f32,
            creature_count as f32,
            self.captures as f32,
            self.leaves_dropped as f32,
            self.nutrients,
            self.invitations as f32,
            self.rejections as f32,
            self.arguments as f32,
            self.passes as f32,
            self.games.iter().filter(|g| g.active).count() as f32,
            occupied as f32,
            self.slots.len() as f32,
            self.broods.len() as f32,
            egg_count as f32,
            self.error as f32,
            self.mode as f32,
            if self.automatic { 1. } else { 0. },
            kinds[0] as f32,
            kinds[1] as f32,
            kinds[2] as f32,
            moods[0] as f32,
            moods[1] as f32,
            moods[2] as f32,
            moods[3] as f32,
            moods[4] as f32,
            0.,
            0.,
        ]);
        for row in &self.decisions {
            self.out[8].extend_from_slice(row);
        }
        for l in &self.leaves {
            self.out[9].push(if l.regrow <= 0. { 1. } else { 0. });
        }
        for c in &self.animals {
            if c.life == 2 {
                c.p.put(&mut self.out[10]);
                self.out[10].push(c.fade);
            }
        }
    }
}
thread_local! {static WORLD:RefCell<World>=RefCell::new(World::new(72));}
#[no_mangle]
pub extern "C" fn ecology_init(seed: u32) {
    WORLD.with(|w| *w.borrow_mut() = World::new(seed));
}
#[no_mangle]
pub extern "C" fn ecology_alloc(length: u32) -> u32 {
    WORLD.with(|w| {
        let mut w = w.borrow_mut();
        w.input.resize(length as usize, 0.);
        w.input.as_mut_ptr() as u32
    })
}
#[no_mangle]
pub extern "C" fn ecology_config(kind: u32, count: u32, stride: u32) {
    WORLD.with(|w| {
        w.borrow_mut()
            .configure(kind, count as usize, stride as usize)
    });
}
#[no_mangle]
pub extern "C" fn ecology_ready() {
    WORLD.with(|w| {
        let mut w = w.borrow_mut();
        w.water.finish();
        w.spring();
        w.environment(0.);
        w.pack();
    });
}
#[no_mangle]
pub extern "C" fn ecology_step(seconds: f64) {
    WORLD.with(|w| w.borrow_mut().step(seconds));
}
#[no_mangle]
pub extern "C" fn ecology_command(kind: u32, a: f32, b: f32) {
    WORLD.with(|w| w.borrow_mut().command(kind, a, b));
}
#[no_mangle]
pub extern "C" fn ecology_set_visitor(x: f32, y: f32, z: f32, radius: f32) {
    WORLD.with(|w| {
        let mut world = w.borrow_mut();
        let count = if radius > 0. {
            1 + ((random(&mut world.seed) * 5.) as usize).min(4)
        } else {
            1
        };
        world.visitor = VisitorInspection::new(V::new(x, y, z), radius, count);
    });
}
#[no_mangle]
pub extern "C" fn ecology_snapshot() {
    WORLD.with(|w| w.borrow_mut().pack());
}
#[no_mangle]
pub extern "C" fn ecology_ptr(kind: u32) -> u32 {
    WORLD.with(|w| {
        w.borrow()
            .out
            .get(kind as usize)
            .map(|v| v.as_ptr() as u32)
            .unwrap_or(0)
    })
}
#[no_mangle]
pub extern "C" fn ecology_len(kind: u32) -> u32 {
    WORLD.with(|w| {
        w.borrow()
            .out
            .get(kind as usize)
            .map(|v| v.len() as u32)
            .unwrap_or(0)
    })
}
