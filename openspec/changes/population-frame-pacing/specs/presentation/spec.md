## ADDED Requirements
### Requirement: Stable snapshot playback
The display SHALL present constant-velocity motion smoothly despite bounded snapshot delivery jitter, preserving corners and speed limits.
#### Scenario: Delayed 30Hz snapshots
- **WHEN** delivery delay varies by up to 55ms and display runs at 60Hz
- **THEN** settled movement remains continuous with fewer than 2 percent frozen moving frames
### Requirement: Distant flower rendering
The renderer SHALL reduce distant plant detail while preserving every plant and its biological transform and restore full geometry nearby.
#### Scenario: City overview and close view
- **WHEN** camera distance changes across the detail thresholds
- **THEN** instance counts and dynamic attributes stay identical while geometry detail changes with hysteresis
