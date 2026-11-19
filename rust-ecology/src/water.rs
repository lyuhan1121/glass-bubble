use super::V;

#[derive(Clone)]
pub struct Edge {
    pub a: usize,
    pub b: usize,
    pub width: f32,
}
#[derive(Clone)]
pub struct Station {
    pub p: V,
    pub node: usize,
    pub half_x: f32,
    pub half_z: f32,
}
#[derive(Clone)]
pub struct Portal {
    pub p: V,
    pub station: usize,
    pub half_x: f32,
    pub half_z: f32,
}
#[derive(Clone, Default)]
pub struct Water {
    pub nodes: Vec<V>,
    pub edges: Vec<Edge>,
    pub stations: Vec<Station>,
    pub portals: Vec<Portal>,
    distances: Vec<Vec<f32>>,
    next: Vec<Vec<usize>>,
    pub visits: Vec<u32>,
    pub entries: Vec<u32>,
    pub exits: Vec<u32>,
    pub portal_turns: Vec<u32>,
}
fn horizontal(a: V, b: V) -> f32 {
    ((a.x - b.x).powi(2) + (a.z - b.z).powi(2)).sqrt()
}
impl Water {
    pub fn configure(&mut self, kind: u32, r: &[f32]) {
        match kind {
            7 => self.nodes.push(V::new(r[0], r[1], r[2])),
            8 => self.edges.push(Edge {
                a: r[0] as usize,
                b: r[1] as usize,
                width: r[2],
            }),
            9 => self.stations.push(Station {
                p: V::new(r[0], -1.5, r[2]),
                node: r[3] as usize,
                half_x: r[4],
                half_z: r[5],
            }),
            10 => self.portals.push(Portal {
                p: V::new(r[0], 0., r[2]),
                station: r[3] as usize,
                half_x: r[4],
                half_z: r[5],
            }),
            _ => {}
        }
    }
    pub fn finish(&mut self) {
        if self.nodes.is_empty() {
            self.nodes = vec![
                V::new(4., -1.5, -24.),
                V::new(4., -1.5, 0.),
                V::new(4., -1.5, 24.),
            ];
            self.edges = vec![
                Edge {
                    a: 0,
                    b: 1,
                    width: 3.25,
                },
                Edge {
                    a: 1,
                    b: 2,
                    width: 3.25,
                },
            ];
            self.stations = vec![Station {
                p: self.nodes[1],
                node: 1,
                half_x: 3.25,
                half_z: 3.,
            }];
            self.portals = vec![Portal {
                p: V::new(4., 0., 0.),
                station: 0,
                half_x: 1.,
                half_z: 2.,
            }];
        }
        let n = self.nodes.len();
        self.distances = vec![vec![f32::INFINITY; n]; n];
        self.next = vec![vec![usize::MAX; n]; n];
        for station in &mut self.stations {
            station.p = self.nodes[station.node];
        }
        for i in 0..n {
            self.distances[i][i] = 0.;
            self.next[i][i] = i;
        }
        for e in &self.edges {
            let d = horizontal(self.nodes[e.a], self.nodes[e.b]);
            self.distances[e.a][e.b] = d;
            self.distances[e.b][e.a] = d;
            self.next[e.a][e.b] = e.b;
            self.next[e.b][e.a] = e.a;
        }
        for k in 0..n {
            for i in 0..n {
                for j in 0..n {
                    let d = self.distances[i][k] + self.distances[k][j];
                    if d < self.distances[i][j] {
                        self.distances[i][j] = d;
                        self.next[i][j] = self.next[i][k];
                    }
                }
            }
        }
        self.visits = vec![0; self.stations.len()];
        self.entries = self.visits.clone();
        self.exits = self.visits.clone();
        self.portal_turns = self.visits.clone();
    }
    pub fn nearest_station(&self, p: V) -> usize {
        self.stations
            .iter()
            .enumerate()
            .min_by(|(_, a), (_, b)| horizontal(a.p, p).total_cmp(&horizontal(b.p, p)))
            .map(|(i, _)| i)
            .unwrap_or(0)
    }
    pub fn choose_station(&mut self, p: V, loads: &[u32]) -> usize {
        let index = (0..self.stations.len())
            .min_by(|&a, &b| {
                let score = |i: usize| {
                    loads[i] as f32 * 50.
                        + horizontal(self.stations[i].p, p).powi(2) * 0.2
                        + self.visits[i] as f32 * 100000.
                };
                score(a).total_cmp(&score(b))
            })
            .unwrap_or(0);
        self.visits[index] += 1;
        index
    }
    pub fn choose_brood_station(&self, p: V, assigned: &[u32]) -> usize {
        (0..self.stations.len())
            .min_by(|&a, &b| {
                let score = |i: usize| {
                    assigned[i] as f32 * 100000. + horizontal(self.stations[i].p, p).powi(2) * 0.2
                };
                score(a).total_cmp(&score(b))
            })
            .unwrap_or(0)
    }
    pub fn portal(&self, station: usize, id: u32) -> usize {
        let list: Vec<usize> = self
            .portals
            .iter()
            .enumerate()
            .filter(|(_, p)| p.station == station)
            .map(|(i, _)| i)
            .collect();
        if list.is_empty() {
            0
        } else {
            list[(id as usize) % list.len()]
        }
    }
    pub fn claim_portal(&mut self, station: usize) -> usize {
        let turn = self.portal_turns[station];
        self.portal_turns[station] += 1;
        self.portal(station, turn)
    }
    pub fn brood_position(&self, station: usize, slot: usize) -> V {
        let s = &self.stations[station];
        let angle = slot as f32 * 2.399963;
        let radius = 0.5 + (slot % 4) as f32 * 0.55;
        V::new(
            s.p.x + angle.cos() * radius,
            -1.0 - (slot % 4) as f32 * 0.45,
            s.p.z + angle.sin() * radius * 1.5,
        )
    }
    fn projection(&self, p: V, e: &Edge) -> V {
        let a = self.nodes[e.a];
        let b = self.nodes[e.b];
        let delta = b.sub(a);
        let u = ((p.x - a.x) * delta.x + (p.z - a.z) * delta.z)
            / (delta.x * delta.x + delta.z * delta.z).max(0.0001);
        a.add(delta.mul(u.clamp(0., 1.)))
    }
    fn nearest_edge(&self, p: V) -> usize {
        self.edges
            .iter()
            .enumerate()
            .min_by(|(_, a), (_, b)| {
                horizontal(self.projection(p, a), p)
                    .total_cmp(&horizontal(self.projection(p, b), p))
            })
            .map(|(i, _)| i)
            .unwrap_or(0)
    }
    pub fn confine(&self, p: V) -> V {
        // Almost every normal swim step remains in its current station or corridor.
        let mut unchanged = p;
        unchanged.y = p.y.clamp(-3.55, 0.3);
        for s in &self.stations {
            if (p.x - s.p.x).abs() <= s.half_x - 0.45 && (p.z - s.p.z).abs() <= s.half_z - 0.45 {
                return unchanged;
            }
        }
        for e in &self.edges {
            let a = self.nodes[e.a];
            let b = self.nodes[e.b];
            let w = e.width - 0.45;
            if p.x >= a.x.min(b.x) - w
                && p.x <= a.x.max(b.x) + w
                && p.z >= a.z.min(b.z) - w
                && p.z <= a.z.max(b.z) + w
            {
                return unchanged;
            }
        }
        let mut best = V::new(4., p.y, 0.);
        let mut distance = f32::INFINITY;
        for e in &self.edges {
            let a = self.nodes[e.a];
            let b = self.nodes[e.b];
            let w = e.width - 0.45;
            let candidate = V::new(
                p.x.clamp(a.x.min(b.x) - w, a.x.max(b.x) + w),
                p.y,
                p.z.clamp(a.z.min(b.z) - w, a.z.max(b.z) + w),
            );
            let d = horizontal(p, candidate);
            if d < distance {
                distance = d;
                best = candidate;
            }
        }
        for s in &self.stations {
            let candidate = V::new(
                p.x.clamp(s.p.x - s.half_x + 0.45, s.p.x + s.half_x - 0.45),
                p.y,
                p.z.clamp(s.p.z - s.half_z + 0.45, s.p.z + s.half_z - 0.45),
            );
            let d = horizontal(p, candidate);
            if d < distance {
                distance = d;
                best = candidate;
            }
        }
        best.y = p.y.clamp(-3.55, 0.3);
        best
    }
    fn clear_segment(&self, p: V, target: V) -> bool {
        // Union of the actual safe station/corridor rectangles along the whole
        // segment: diagonal shortcuts are allowed only where water really exists.
        fn clip(p: V, q: V, x0: f32, x1: f32, z0: f32, z1: f32) -> Option<(f32, f32)> {
            let mut lo: f32 = 0.;
            let mut hi: f32 = 1.;
            for (a, b, min, max) in [(p.x, q.x, x0, x1), (p.z, q.z, z0, z1)] {
                let d = b - a;
                if d.abs() < 1e-6 {
                    if a < min || a > max {
                        return None;
                    }
                } else {
                    let u = (min - a) / d;
                    let v = (max - a) / d;
                    lo = lo.max(u.min(v));
                    hi = hi.min(u.max(v));
                    if lo > hi {
                        return None;
                    }
                }
            }
            Some((lo, hi))
        }
        let mut ranges = Vec::with_capacity(self.stations.len() + self.edges.len());
        for s in &self.stations {
            if let Some(r) = clip(
                p,
                target,
                s.p.x - s.half_x + 0.45,
                s.p.x + s.half_x - 0.45,
                s.p.z - s.half_z + 0.45,
                s.p.z + s.half_z - 0.45,
            ) {
                ranges.push(r);
            }
        }
        for e in &self.edges {
            let a = self.nodes[e.a];
            let b = self.nodes[e.b];
            let w = e.width - 0.45;
            if let Some(r) = clip(
                p,
                target,
                a.x.min(b.x) - w,
                a.x.max(b.x) + w,
                a.z.min(b.z) - w,
                a.z.max(b.z) + w,
            ) {
                ranges.push(r);
            }
        }
        ranges.sort_unstable_by(|a, b| a.0.total_cmp(&b.0));
        let mut covered: f32 = 0.;
        for (lo, hi) in ranges {
            if lo > covered + 1e-5 {
                return false;
            }
            covered = covered.max(hi);
            if covered >= 1. - 1e-5 {
                return true;
            }
        }
        false
    }
    pub fn waypoint(&self, p: V, target: V) -> V {
        let from_station = self.nearest_station(p);
        if from_station == self.nearest_station(target) {
            let s = &self.stations[from_station];
            let inside = |v: V| {
                (v.x - s.p.x).abs() < s.half_x - 0.45 && (v.z - s.p.z).abs() < s.half_z - 0.45
            };
            if inside(p) && inside(target) {
                return target;
            }
        }
        if self.clear_segment(p, target) {
            return target;
        }
        let a = &self.edges[self.nearest_edge(p)];
        let b = &self.edges[self.nearest_edge(target)];
        if a.a == b.a && a.b == b.b {
            return target;
        }
        let mut best = f32::INFINITY;
        let mut from = a.a;
        let mut to = b.a;
        for i in [a.a, a.b] {
            for j in [b.a, b.b] {
                let d = horizontal(p, self.nodes[i])
                    + self.distances[i][j]
                    + horizontal(target, self.nodes[j]);
                if d < best {
                    best = d;
                    from = i;
                    to = j;
                }
            }
        }
        let mut waypoint = if horizontal(p, self.nodes[from]) > 0.45 {
            self.nodes[from]
        } else if from == to {
            target
        } else {
            let next = self.next[from][to];
            if next == usize::MAX {
                self.nodes[from]
            } else {
                self.nodes[next]
            }
        };
        if from != to {
            let next = self.next[from][to];
            if next != usize::MAX {
                let after = if next != to {
                    self.next[next][to]
                } else {
                    next
                };
                for index in [after, next] {
                    if index != usize::MAX && self.clear_segment(p, self.nodes[index]) {
                        waypoint = self.nodes[index];
                        break;
                    }
                }
            }
        }
        waypoint.y = target.y;
        waypoint
    }
    pub fn passage_point(&self, portal: usize, y: f32, id: u32) -> V {
        let q = &self.portals[portal.min(self.portals.len() - 1)];
        let side = if id % 2 == 0 { 1. } else { -1. };
        let u = ((y - 1.) / 1.6).clamp(-1., 1.) * side;
        V::new(q.p.x + (q.half_x - 0.4) * 0.8 * u, y,
            q.p.z + (q.half_z - 0.4) * 0.8 * u)
    }
    pub fn exit_target(&self, p: V, portal: usize, id: u32) -> V {
        let center = self.passage_point(portal, -0.6, id);
        // Stay below the slab until aligned. At y=0.2 the old rule started
        // rising outside the narrower collision opening and deadlocked at y=0.3.
        if p.y < -0.2 && horizontal(p, center) > 0.12 {
            self.waypoint(p, V::new(center.x, p.y, center.z))
        } else {
            self.passage_point(portal, 3.8, id)
        }
    }
    pub fn entry_target(&self, p: V, portal: usize, target: V, id: u32) -> V {
        if p.y > 0.2 {
            let upper = self.passage_point(portal, 2.6, id);
            if self.through_opening(p) && (p.y < 2.6 || p.y < 3. && horizontal(p, upper) < 0.2) {
                self.passage_point(portal, -1., id)
            } else { upper }
        } else {
            self.waypoint(p, target)
        }
    }
    pub fn passage_destination(&self, p: V, portal: usize, descending: bool) -> V {
        // During a passage use the hole actually occupied, even if the next
        // foraging destination has already chosen another portal.
        let index = self
            .portals
            .iter()
            .enumerate()
            .min_by(|(_, a), (_, b)| horizontal(p, a.p).total_cmp(&horizontal(p, b.p)))
            .map(|(i, _)| i).unwrap_or(portal);
        let q = &self.portals[index];
        let mut best = p;
        let mut distance = -1.;
        for x in [-1., 1.] {
            for z in [-1., 1.] {
                let candidate = V::new(q.p.x + x * (q.half_x - 0.4) * 0.8,
                    if descending { -0.8 } else { 3.2 },
                    q.p.z + z * (q.half_z - 0.4) * 0.8);
                let d = horizontal(p, candidate);
                if d > distance { distance = d; best = candidate; }
            }
        }
        best
    }
    pub fn passage_velocity(&self, p: V, destination: V) -> V {
        destination.sub(p).limit(0.9)
    }
    pub fn through_opening(&self, p: V) -> bool {
        self.portals
            .iter()
            .any(|q| (p.x - q.p.x).abs() < q.half_x - 0.4 && (p.z - q.p.z).abs() < q.half_z - 0.4)
    }
}
