## ADDED Requirements

### Requirement: Staggered visitor mist
Each city visitor inspection SHALL recruit a randomly sized group of one to five of the closest eligible creatures, limited by availability. Selected creatures SHALL start mist at separate simulation times.

#### Scenario: Multiple candidates are available
- **WHEN** an unfamiliar visitor arrives near several eligible creatures
- **THEN** the closest eligible creatures are selected up to the sampled group size and their visible mist starts are staggered

#### Scenario: Spray audio is enabled
- **WHEN** a selected creature begins spraying within audio range
- **THEN** the spray sound builds gradually and lasts longer than the previous 1.25-second effect

### Requirement: Solid visitors and reliable mist
A city visitor SHALL have a collision envelope covering its visible geometry. A selected inspector SHALL start mist when it reaches the safe approach range and turns toward the visitor.

#### Scenario: A creature flies toward the visitor
- **WHEN** a flight step would intersect the visitor envelope
- **THEN** the creature takes a clear alternative or stops outside the envelope

#### Scenario: An inspector reaches the visitor
- **WHEN** an active inspector reaches spray range while facing the visitor
- **THEN** its staggered mist can start during approach or at the beginning of the circuit
