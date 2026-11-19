## ADDED Requirements
### Requirement: Bounded visual rotation
The display SHALL bound yaw and pitch angular speed and acceleration independently of abrupt raw direction changes.
#### Scenario: Alternating headings
- **WHEN** raw headings alternate sharply while the creature moves continuously
- **THEN** the visible body turns smoothly without instantaneous flips
#### Scenario: Stable identity
- **WHEN** snapshot IDs reorder or a model pool slot changes
- **THEN** each creature retains its own filtered orientation
#### Scenario: Pause and reset
- **WHEN** the simulation pauses or resets
- **THEN** rotation freezes or resets without residual angular velocity
