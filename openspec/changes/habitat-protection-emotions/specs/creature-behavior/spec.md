## ADDED Requirements
### Requirement: Explore the safe habitat
The simulation SHALL allow free flight beyond predator-flower bounds while preserving solid collision constraints.
#### Scenario: Flowers occupy only part of the city
- **WHEN** 320 animals explore the configured habitat
- **THEN** multiple animals reach safe space outside the flower footprint
### Requirement: Bounded protective invisibility
The simulation SHALL avoid flower mouths and limit each protective cloak episode to a short interval without indefinite refresh during contact.
#### Scenario: Sustained contact
- **WHEN** a threat remains present
- **THEN** protection expires and cannot rearm until a safe interval
#### Scenario: Water passage
- **WHEN** an animal crosses a real water opening
- **THEN** short protection is available without changing its fixed diagonal passage
### Requirement: Observable social emotions
The simulation SHALL increase opportunities and visible duration for socially caused joy, anger and sadness while retaining the population threshold and normal-time floor.
#### Scenario: Healthy adult population
- **WHEN** a seeded 320-animal city simulation runs for 90 seconds
- **THEN** all three emotions occur and visible occupancy exceeds the recorded previous baseline
#### Scenario: Juvenile eats successfully
- **WHEN** a juvenile actually consumes food and the living population is at least six
- **THEN** it can express joy without joining an adult game or bypassing nutrition-based growth
