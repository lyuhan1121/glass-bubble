## Context
The Rust ecology owns inspection movement. The city renderer consumes inspection progress to trigger mist.

## Decisions
- Rank eligible creatures by distance after checking the approach and inspection path.
- Keep inspection progress per creature and stagger approach and emission.
- Lower the filtered-noise peak and use a slower attack and release.
