## ADDED Requirements
### Requirement: Vertical habitat coverage
The simulation SHALL include sustained middle and high altitude flight while preserving low water-oriented activity and collision safety.
#### Scenario: Three hundred animals start
- **WHEN** the population start button is activated
- **THEN** animals occupy safe low, middle and high altitude locations
### Requirement: Population start control
The interface SHALL provide a visible keyboard-accessible button to start a new running simulation with exactly 300 adult animals.
#### Scenario: Starting while paused
- **WHEN** the user activates the button from a paused old simulation
- **THEN** the clock resets, the population is 300 and automatic simulation runs
#### Scenario: Repeated start
- **WHEN** the button is activated again
- **THEN** the population resets to 300 rather than adding 300
