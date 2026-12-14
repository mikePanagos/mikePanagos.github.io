# Spec Delta

## Purpose

Makes the Kappa tracker installable to a phone home screen and lets its interface open without a network connection, so a player can review and export their progress anywhere.

## ADDED Requirements

### Requirement: Installable web app
The app SHALL provide a web app manifest with a name, icons, and display mode, so that the browser offers to install it to the device home screen.

#### Scenario: Install prompt available
- **WHEN** the player opens the app in a supported mobile browser
- **THEN** the browser can offer to install the app to the home screen

### Requirement: Offline app shell
The app's own files (HTML, CSS, JavaScript, manifest, and icons) SHALL be cached by a service worker so the interface opens without network access after its first successful load.

#### Scenario: Open offline
- **WHEN** the player opens the installed app without network access after a successful earlier load
- **THEN** the interface loads and displays the cached game data

#### Scenario: App update
- **WHEN** a new version of the app files is published
- **THEN** the service worker fetches the new files so the next load uses them

### Requirement: Offline API behavior
When the device is offline, the app SHALL NOT attempt API requests and SHALL show an offline notice on the Refresh control.

#### Scenario: Refresh while offline
- **WHEN** the player taps Refresh while the device is offline
- **THEN** no request is sent and an offline message is shown
