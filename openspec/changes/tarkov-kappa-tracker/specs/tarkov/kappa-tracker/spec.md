# Spec Delta

## Purpose

Lets a player track progress toward the Kappa container in selected game modes by marking required collectibles and completed tasks, and exporting those selections as a JSON file.

## ADDED Requirements

### Requirement: Two-page navigation
The app SHALL present exactly two pages, Collectibles and Tasks, and SHALL let the player switch between them with a persistent navigation control.

#### Scenario: Switching pages
- **WHEN** the player taps the Tasks control while on the Collectibles page
- **THEN** the Tasks page is shown and the Collectibles page is hidden

### Requirement: Collectible toggle
The Collectibles page SHALL show one tile per Kappa-required collectible item, using its icon. Tapping a tile SHALL toggle its collected state.

#### Scenario: Marking a collectible as collected
- **WHEN** the player taps an uncollected collectible tile
- **THEN** the tile's icon is highlighted green and the collected state is saved

#### Scenario: Unmarking a collectible
- **WHEN** the player taps a collected collectible tile
- **THEN** the tile returns to its grayed-out uncollected appearance and the change is saved

### Requirement: Task toggle
The Tasks page SHALL list every Kappa-required task. Tapping a task SHALL toggle its completed state.

#### Scenario: Completing a task
- **WHEN** the player taps an incomplete task
- **THEN** the task is shown in green and the completed state is saved

#### Scenario: Incomplete task appearance
- **WHEN** a task is not marked complete
- **THEN** the task is shown grayed out

### Requirement: Game mode selection
The app SHALL provide a dropdown for selecting the game mode (regular, pve, pvp-season). Switching the game mode SHALL fetch and display the Kappa data for the selected mode.

#### Scenario: Select game mode
- **WHEN** the player selects "PvE" from the game mode dropdown
- **THEN** the app fetches data for the PvE mode and displays its Kappa tasks and collectibles

#### Scenario: Cached game mode restored
- **WHEN** the player reopens the app
- **THEN** the previously selected game mode is shown and its cached data is displayed

### Requirement: Selections persist locally
The app SHALL store collected collectibles and completed tasks per game mode in the browser's local storage on the device. Selections SHALL be restored per game mode when the app is reopened. No selection SHALL be sent to any server.

#### Scenario: Restore after reopening
- **WHEN** the player closes and reopens the app
- **THEN** previously collected collectibles and completed tasks for the active game mode are shown as they were

### Requirement: Export selections as JSON
The app SHALL provide an Export JSON control that generates a JSON file containing all saved selections and downloads it to the device.

#### Scenario: Successful export
- **WHEN** the player taps Export JSON
- **THEN** a file is generated and offered for download containing the game mode, the IDs of collected collectibles, and the IDs of completed tasks

#### Scenario: Export with no selections
- **WHEN** the player taps Export JSON and nothing has been selected
- **THEN** a file is still generated with the game mode, an empty collectible list, and an empty task list
