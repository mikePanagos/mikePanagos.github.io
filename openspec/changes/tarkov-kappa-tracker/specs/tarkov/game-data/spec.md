# Spec Delta

## Purpose

Defines how the Kappa tracker obtains its item, icon, and task data from the tarkov.dev API, keeps that data on the device, and limits API calls to the initial load and the player's explicit Refresh action.

## ADDED Requirements

### Requirement: Initial data load
When the app is opened and no cached game data exists on the device, the app SHALL fetch the Kappa-required collectible items, their icons, and the Kappa-required tasks from the tarkov.dev API and store the result locally.

#### Scenario: First launch
- **WHEN** the player opens the app for the first time on a device
- **THEN** the app requests the data from the tarkov.dev API once and displays it after it is stored locally

#### Scenario: Load failure
- **WHEN** the initial request fails
- **THEN** the app shows an error message with a retry option and does not show partial data as complete

### Requirement: Cached data use
When cached game data exists on the device, the app SHALL display it without calling the tarkov.dev API.

#### Scenario: Subsequent launch
- **WHEN** the player opens the app and cached game data exists
- **THEN** no request is made to the tarkov.dev API and the cached data is displayed

### Requirement: Manual refresh
The app SHALL provide a Refresh control. Activating it SHALL re-fetch the game data for the current game mode from the tarkov.dev API and replace the cached copy. This SHALL be the only action after the initial load that calls the API, except for switching game modes.

#### Scenario: Refresh succeeds
- **WHEN** the player taps Refresh and the request succeeds
- **THEN** the cached game data is replaced with the new data and the pages show the updated data

#### Scenario: Refresh fails
- **WHEN** the player taps Refresh and the request fails
- **THEN** the previously cached data is kept and an error message is shown

#### Scenario: No automatic refresh
- **WHEN** time passes or the app is reopened without the player tapping Refresh
- **THEN** no request is made to the tarkov.dev API

### Requirement: Selections survive data refresh
Refreshing game data SHALL NOT clear the player's saved selections, provided the item and task identifiers still exist.

#### Scenario: Refresh keeps progress
- **WHEN** the player refreshes data after marking items and tasks
- **THEN** the previously marked items and tasks remain marked

#### Scenario: Mode switch triggers fetch
- **WHEN** the player switches to a new game mode
- **THEN** the app fetches data for that mode, caches it, and displays its Kappa collectibles and tasks

### Requirement: Display names from translation endpoint
The app SHALL fetch `/{gameMode}/tasks_en` and `/{gameMode}/items_en` to obtain English display names. Raw name fields in the data endpoints SHALL be replaced with the English names found in the `_en` responses, matching by constructing a lookup key from the id.

#### Scenario: Task name resolved
- **WHEN** a task with id `597a0e5786f77426d66c0636` is loaded
- **THEN** its display name is looked up as `"597a0e5786f77426d66c0636 name"` in the `tasks_en` payload

#### Scenario: Item name resolved
- **WHEN** an item with id `5bc9c1e2d4351e00367fbcf0` is loaded
- **THEN** its display name is looked up as `"5bc9c1e2d4351e00367fbcf0 Name"` in the `items_en` payload

### Requirement: Icons available from cache
Item icons referenced by the cached data SHALL be stored on the device so that the Collectibles page displays them without network access after they have been loaded once.

#### Scenario: Offline icon display
- **WHEN** the player opens the app without network access and icons were cached previously
- **THEN** the Collectibles page shows the icons from the device
