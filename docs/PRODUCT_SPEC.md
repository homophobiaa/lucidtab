# LucidTab product specification

This is the product owner's original brief, preserved verbatim (only Markdown headings were added).
It is the source of truth for scope and acceptance. Do not edit the requirements to match the
implementation: record deviations and platform limits in [PROGRESS.md](PROGRESS.md) and
[ARCHITECTURE.md](../ARCHITECTURE.md).

Acceptance criteria are in section 18; testing requirements are in section 16.

## 1. Objective
Build LucidTab, a premium, thoughtfully designed new tab replacement extension for Microsoft Edge.
You are responsible for the complete product lifecycle, including planning, architecture, design, implementation, testing, documentation, GitHub repository management, installation, distribution, automatic updates and future maintainability.
Your primary objective is to deliver a polished, production-quality, genuinely usable application within this session, rather than a prototype, proof of concept or partially implemented MVP.
Approach this project as its autonomous lead software engineer, product designer, QA engineer and maintainer.
## 2. Context and motivation
I have used Microsoft Edge as my primary browser for approximately four years and genuinely like its core browser functionality. However, its native new tab experience lacks the premium, cohesive design quality I expect from modern software.
Even with the MSN feed, advertisements and most unnecessary functionality disabled, the remaining new tab page feels generic, visually unrefined and insufficiently thoughtful.
LucidTab should solve this without requiring me to switch browsers or sacrifice the functionality I already use.
A significant inspiration for this project is Microsoft's own Edge 2026 Year in Review campaign:
https://explore.microsoft.com/en-us/edge/update/year-in-review
The campaign demonstrates exceptional typography, smooth animations, atmospheric backgrounds, beautifully composed layouts, tasteful visual details and a confident, playful identity.
LucidTab should capture that level of design quality while remaining an original product with its own distinct visual identity.
It should feel like something developed by a small, design-obsessed premium software company rather than a generic browser extension.
## 3. Working methodology and autonomy
Attempt to complete this project end-to-end from this single prompt.
You are authorized to make reasonable technical, architectural and design decisions independently.
You should:

* Research relevant documentation and browser APIs independently.
* Inspect the available development environment and existing tools.
* Establish a sensible implementation plan.
* Set up the project and repository.
* Implement features in a logical sequence.
* Test and visually inspect your own work.
* Identify and fix issues proactively.
* Iterate on the implementation and visual design.
* Maintain documentation throughout development.
* Create meaningful Git commits.
* Complete packaging, installation and distribution workflows.

Do not stop after creating a project scaffold, design mockup or initial implementation.
Do not repeatedly ask me whether you should proceed with obvious next steps.
Do not ask questions that can reasonably be answered through documentation, experimentation or sensible defaults.
Only interrupt me when:

* A genuinely consequential product decision cannot reasonably be made independently.
* Required credentials or authentication are unavailable.
* An irreversible or potentially destructive action requires approval.
* A manual action on my computer cannot be performed through the available tools.
* A significant technical limitation requires choosing between materially different approaches.

If a non-critical issue arises, document it, make the best reasonable decision and continue.
Do not interpret autonomy as permission to expose credentials, weaken system security, overwrite unrelated files or perform destructive Git operations.
## 4. Product identity
Product name: LucidTab
Product category: Premium browser new tab extension
Repository: LucidTab, or `lucidtab` according to conventional GitHub naming.
Target platform: Microsoft Edge on Windows, with compatibility with other Chromium-based desktop browsers where reasonably achievable.
Distribution model: Public, open-source GitHub repository with GitHub Releases and a custom automatic updater.
Suggested brand philosophy: Clarity, intentionality, speed and thoughtful software design.
Develop a cohesive, original visual identity, including:

* A recognizable but understated logo.
* Extension icons in all required resolutions.
* A consistent color system.
* A carefully chosen typography system.
* Consistent visual language across the main application, settings and documentation.

Avoid introducing branding or decorative text that unnecessarily occupies space in the primary new tab interface.
## 5. Design requirements
Design is one of the most important parts of this project. Treat it as a first-class product requirement, not something to improve after implementing functionality.
Visual influences
Use the following as general quality references:

* Linear.
* Raycast.
* Apple software and websites.
* Arc browser.
* Microsoft's Edge Year in Review campaign.
* High-quality contemporary editorial and digital product design.

Do not directly reproduce proprietary interfaces or identities.
Required characteristics
LucidTab must feel:

* Premium.
* Modern.
* Minimalistic.
* Sophisticated.
* Fluid.
* Intentional.
* Useful.
* Personal.
* Fast.

Avoid the following

* Generic AI-generated dashboard aesthetics.
* Excessive glassmorphism.
* Overuse of gradients.
* Unnecessary cards and nested containers.
* Excessively rounded corners on everything.
* Gratuitous decorative badges.
* Gratuitous labels, headings and explanatory text.
* Motivational quotes.
* Generic productivity dashboard layouts.
* Oversized greetings that serve no meaningful purpose.
* Excessive whitespace at the expense of usability.
* Visually overwhelming shortcut grids.
* Overly flashy animations.
* Huge numbers of visible controls.
* Minimalism that sacrifices functionality.

Minimalism should mean deliberate design, not simply hiding useful features.
Visual presets
Provide at least two fully developed visual directions:
Atmospheric

* High-quality photographic or video backgrounds.
* Carefully composed foreground elements.
* Appropriate contrast and readability treatments.
* Tasteful transparency where useful.
* An immersive but highly functional experience.

Editorial / Artistic

* Beautiful, confident typography.
* Carefully selected solid colors, gradients, textures or tasteful abstract visuals.
* A coherent art-directed composition.
* Less reliance on conventional landscape wallpapers.

Both presets should feel like complete, professionally designed experiences rather than minor variations of the same theme.
Users should be able to customize both presets extensively.
Animation
Implement refined, performant animations for:

* Initial page appearance.
* Shortcut interactions.
* Search interactions.
* Settings panels.
* Theme transitions.
* Command palette.
* Context menus.
* Background transitions.

Animations must never delay normal browsing or make frequently performed actions feel slower.
Respect the operating system's reduced-motion preference.
Responsiveness
Support:

* Standard desktop monitors.
* 4K monitors.
* Ultrawide monitors.
* Laptop screens.
* Resized browser windows.
* Different Windows DPI and display scaling configurations.
* Browser zoom.

The main page should look excellent and remain practical with approximately 20 or more visible shortcuts, not just with three handpicked icons in a promotional screenshot.
## 6. Functional requirements
The fundamental goal is to preserve as much useful functionality as reasonably possible from Edge's native new tab page while improving it.
### 6.1 Automatic website shortcuts
This is an essential feature.
My current Edge shortcuts are generated automatically based on browsing activity, rather than being manually configured.
LucidTab must provide an equivalent experience.
Use supported Chromium extension APIs such as `chrome.topSites` and, where necessary and justified, `chrome.history`.
Implement:

* Automatic population of frequently visited websites.
* Dynamic updates based on browsing activity.
* Website titles.
* Favicons.
* Sensible deduplication.
* Configurable shortcut count.
* Customizable shortcut appearance and size.
* Appropriate handling of different useful pages belonging to the same domain.
* Graceful handling of missing favicons and unavailable history data.

Do not assume `chrome.topSites` alone will necessarily return enough appropriate results. Investigate its behavior in Microsoft Edge and supplement it if necessary.
If implementing a custom ranking algorithm, consider visit frequency, recency, repeated usage, duplicate URLs and undesirable temporary pages.
Perform this processing locally. Never upload browsing history to an external server.
### 6.2 Manual shortcut management
Provide:

* Adding custom shortcuts.
* Editing URLs and names.
* Pinning shortcuts.
* Removing shortcuts.
* Hiding automatically generated suggestions.
* Unhiding previously hidden websites.
* Drag-and-drop reordering.
* Automatic and manual ordering modes.
* Optional shortcut grouping.
* Custom icons where appropriate.
* Context menus with relevant actions.
* Sensible handling of pinned shortcuts alongside automatically generated ones.

Manual pins should not prevent the remaining unpinned positions from updating automatically.
Do not require me to organize everything into categories before using the extension.
### 6.3 Search
Implement a beautiful, highly functional central search experience.
Support:

* Configurable search engines.
* Using the browser's default search engine where supported.
* Google, Bing, DuckDuckGo and custom search URLs.
* Direct URL navigation.
* Keyboard navigation.
* Search suggestions and autocomplete.
* Relevant bookmark and browsing-history suggestions.
* Sensible distinction between URLs and search queries.
* Opening results in the current or a new tab where appropriate.

External search suggestion providers must be optional, appropriately disclosed and implemented with privacy in mind.
Do not break the browser's native address bar behavior.
Opening a new tab and immediately typing into the browser address bar should continue to work naturally.
### 6.4 Command palette
Implement a polished, Raycast-inspired command palette using a distinct original interface.
The command palette should allow searching and accessing:

* Open browser tabs.
* Bookmarks.
* Browsing history.
* Recently closed tabs.
* Website shortcuts.
* Browser settings and utilities.
* Relevant LucidTab actions.

Support fuzzy searching, keyboard navigation, useful result categorization and configurable keyboard shortcuts where technically feasible.
Use appropriate permissions and browser APIs.
Avoid conflicts with important existing browser shortcuts.
### 6.5 Browser functionality and integration
Preserve convenient access to browser functionality, including:

* Edge settings.
* Edge appearance and theme settings.
* Edge extensions.
* Browser history.
* Downloads.
* Favorites and bookmarks.
* Recently closed tabs.
* Open tabs.
* Browser utilities normally accessible from the native new tab page.

Investigate the actual supported mechanisms for opening internal browser pages from extensions.
Where a browser limitation prevents opening an internal page programmatically, provide a sensible alternative rather than relying on unsupported hacks.
Do not modify or interfere with:

* Browser passwords.
* Autofill.
* Existing browser appearance.
* Vertical tabs.
* Workspaces.
* Browser account synchronization.
* Browser performance settings.
* Existing unrelated extensions.
* Browser security settings.

LucidTab is a new tab replacement, not a browser modification framework.
### 6.6 Backgrounds
Support:

* High-quality photographic backgrounds.
* Curated background collections.
* Custom uploaded images.
* Custom video backgrounds where appropriate.
* Optional automatic background rotation.
* Static backgrounds.
* Backgrounds that adapt to time of day where possible.
* Solid colors.
* Gradients and artistic visual presets.
* Adjustable blur, dimming and contrast.
* Cached backgrounds for fast loading and offline use.

Investigate reliable background providers and their terms of use.
Use appropriately licensed assets. Do not copy Microsoft's proprietary campaign artwork or depend on undocumented Microsoft image endpoints.
Bundle a selection of attractive fallback backgrounds so the extension remains visually complete without internet access.
Video must be muted by default, optionally disabled and optimized for performance.
### 6.7 Clock and weather
Provide configurable clock and weather functionality.
Requirements:

* Optional clock.
* 12-hour and 24-hour formats.
* Local timezone.
* Optional date display.
* Optional current weather.
* Celsius and Fahrenheit support.
* Configurable location.
* Automatic location detection only with appropriate permission.
* Forecast access if useful.
* Cached weather data.
* Useful loading and offline states.

Prefer a reliable weather provider that does not require the user to maintain an API key or paid account, if reasonably possible.
Weather must never block initial page rendering.
These widgets should be understated and visually integrated, not enormous dashboard cards.
### 6.8 Settings
Build a genuinely polished settings interface that matches the quality of the main page.
It should provide comprehensive customization for:

* Visual presets.
* Themes and color modes.
* Typography.
* Backgrounds.
* Shortcuts.
* Search.
* Layout.
* Clock and weather.
* Keyboard shortcuts.
* Animations.
* Privacy.
* Synchronization.
* Updates.
* Import and export.
* Accessibility.

Group settings logically, use sensible defaults and hide advanced options from users who do not need them.
Consider a live preview where appropriate.
Include individual reset options and a complete reset-to-defaults option with appropriate confirmation.
### 6.9 Product scope
LucidTab should primarily remain a premium browser launcher.
Do not turn it into a Notion replacement or an overwhelming productivity dashboard.
Do not include unnecessary:

* News feeds.
* Social media feeds.
* Advertisements.
* Shopping promotions.
* AI assistants.
* Calendars.
* To-do systems.
* Financial dashboards.
* Habit trackers.
* Accounts or subscription systems.

Focus on making core browsing functionality exceptional.
## 7. Technical architecture
Choose a modern, maintainable and appropriately lightweight technology stack.
Consider:

* TypeScript.
* React or an appropriate lighter alternative.
* Vite.
* A sensible CSS architecture.
* Manifest V3.
* Supported Chromium extension APIs.

You may select the final stack independently.
Do not introduce a framework merely for the sake of using it.
Avoid:

* Unnecessary backend services.
* External databases.
* Authentication systems.
* Microservices.
* Excessive abstraction.
* Large, unnecessary runtime dependencies.
* Overly elaborate state management solutions.
* Premature optimization of irrelevant components.

Prefer a self-contained, locally installed extension with minimal external dependencies.
Use `chrome_url_overrides` or the supported equivalent to replace the native new tab page.
Respect Manifest V3 security restrictions. Do not download and execute remote JavaScript through the extension, circumvent extension restrictions or weaken Content Security Policy.
External services should provide data or appropriately licensed assets, not executable application logic.
Request only necessary browser permissions. Explain each permission in the documentation.
Organize the application into coherent modules with clear responsibilities and maintainable boundaries.
Implement graceful handling of unavailable or unsupported extension APIs.
## 8. Performance requirements
Performance is critical because this is a page that may be opened hundreds of times per day.
Goals:

* Near-instant initial rendering.
* No unnecessary network requests on every new tab.
* No unnecessary startup animations.
* No blocking requests for weather, backgrounds or updates.
* No blank-screen loading experience caused by external services.
* Minimal memory overhead.
* Minimal background CPU usage.
* Appropriate asset compression.
* Efficient caching.
* No duplicate timers or repeated unnecessary background processes.
* Lazy loading of settings and secondary functionality where appropriate.

Core functionality should remain usable offline, including cached backgrounds, shortcuts, settings and locally available browser data.
Video backgrounds and visual effects must be performance-conscious.
Establish realistic, measurable performance targets and test against them where possible.
## 9. Synchronization and persistence
Support automatic settings synchronization across computers wherever technically feasible.
I use multiple Windows computers and do not want to manually recreate my preferences on every device.
Investigate Microsoft Edge's actual support for extension storage synchronization, particularly for unpacked extensions.
Use supported browser storage APIs appropriately, such as:

* `chrome.storage.sync` for small synchronized preferences where supported.
* `chrome.storage.local` for device-specific settings and persistent local data.
* IndexedDB or other suitable local storage for larger assets and caches.

Synchronize appropriate data such as:

* Manually pinned shortcuts.
* Hidden websites.
* Shortcut groups.
* Theme preferences.
* Layout settings.
* Search engine preferences.
* Clock and weather preferences.
* General customization settings.

Automatically generated shortcut suggestions may remain device-specific if that produces a better experience.
Do not attempt to synchronize large images or video files through limited browser synchronization storage.
Ensure a stable extension ID across installations where technically supported, using a consistently managed public manifest key if appropriate. Never commit a private signing key.
Implement:

* Versioned settings schemas.
* Safe settings migrations.
* Import and export.
* Backup and restore.
* Validation of imported settings.
* Sensible conflict handling.
* Preservation of settings during updates.

Synchronization limitations must be documented honestly.
If browser-native synchronization does not work reliably for unpacked extensions, investigate a lightweight, privacy-conscious alternative. Do not introduce a substantial cloud infrastructure or claim synchronization works when it has not been verified.
## 10. GitHub repository
Create and maintain a public, open-source GitHub repository for LucidTab.
Use the authenticated GitHub CLI or available GitHub tooling.
Inspect the current environment and GitHub authentication before creating the repository.
If a suitable repository already exists, inspect its contents and remotes before modifying it. Do not overwrite unrelated work.
Configure:

* Descriptive repository name.
* Appropriate description and topics.
* A suitable open-source license, preferably MIT unless another license is justified.
* Appropriate `.gitignore`.
* Consistent project structure.
* Sensible branch and commit strategy.
* Clear release management.
* GitHub Actions CI/CD.
* Dependency management.
* Automated tests where appropriate.
* Meaningful commit history.

Do not commit:

* Credentials.
* API tokens.
* Private signing keys.
* Local user data.
* Browser history.
* Personal bookmarks.
* Machine-specific configurations.
* Generated dependency directories.
* Unnecessary build artifacts.
* Assets without appropriate redistribution rights.

Public repository defaults and automated example data must not expose my personal information.
Commits should represent meaningful development milestones, not one enormous final commit or hundreds of irrelevant micro-commits.
Push completed work to GitHub.
Do not artificially complicate development with unnecessary pull requests, branches or issue tracking for every trivial action.
## 11. Installation
LucidTab should be installable as a locally loaded, unpacked Edge extension without Microsoft Store publication.
Implement a convenient Windows installation workflow.
Provide:

* A PowerShell 7.4+ installation script.
* A convenient BAT launcher.
* Automatic detection of required prerequisites.
* Clear failure messages.
* Sensible per-user installation directory.
* Installation without unnecessary administrator privileges.
* Initial download of the latest stable GitHub Release.
* Verification of release integrity.
* Creation of the required update mechanism.

Use a stable installation path so the browser continues recognizing the extension after updates.
The installer should guide the user through the unavoidable one-time manual Edge setup:

1. Open `edge://extensions`.
2. Enable Developer Mode.
3. Select Load unpacked.
4. Choose the installed extension directory.
5. Verify the new tab page.

Automate only what can be done through supported, reliable mechanisms.
Do not manipulate browser profile databases or undocumented browser configuration files to bypass installation restrictions.
The procedure for setting up LucidTab on a second computer should be exceptionally simple.
## 12. Automatic updates
This is a core product requirement, not an optional future feature.
Build a complete GitHub Releases-based automatic update system.
The update architecture should approximately follow:
GitHub source repository → GitHub Actions → Versioned release → Local update checker → Installed extension update.
Implement:
Release management

* Semantic versioning.
* Version consistency between application metadata, extension manifest and release tags.
* Automated build artifacts.
* Versioned GitHub Releases.
* Clear release notes.
* Reliable distinction between stable and prerelease versions.

Local updater
Create a lightweight updater using PowerShell 7.4+ or another justified Windows-native approach.
The updater should:

* Check the official LucidTab GitHub repository for newer stable releases.
* Compare installed and available versions.
* Avoid downloading unchanged releases.
* Download updates to a temporary directory.
* Verify package integrity and authenticity to a reasonable, documented standard.
* Validate expected package structure.
* Safely stage updates.
* Preserve the extension installation path.
* Preserve user settings.
* Prevent partial or corrupted installations.
* Roll back if installation fails.
* Handle interrupted downloads.
* Handle GitHub API rate limits.
* Avoid concurrent update operations.
* Maintain concise diagnostic logs.
* Avoid flashing unnecessary console windows.

Use a Windows Scheduled Task or another lightweight, reliable mechanism to check for updates automatically.
Prefer checking at user login and periodically thereafter rather than maintaining an always-running process.
Include a manual update command.
Update reliability and security
Do not blindly download and execute arbitrary scripts from GitHub.
Treat release downloads and local update operations as security-sensitive.
Restrict updates to the intended repository and recognized release artifacts.
Use HTTPS, validate paths, prevent ZIP traversal, and implement meaningful integrity verification. Consider signed manifests or release attestations where supported. Clearly distinguish checksum verification from independent authenticity verification.
Document how GitHub account or repository compromise is mitigated, where reasonably possible.
Never embed secrets in distributed scripts.
Browser reload behavior
Investigate how unpacked Edge extensions behave when their underlying assets, manifests and service worker files are updated.
Implement a supported, reliable reload strategy where possible.
If some updates require a manual extension reload or browser restart, communicate that accurately and provide the least intrusive experience possible.
Do not forcibly close Microsoft Edge or discard the user's open tabs.
Once installation is complete, the normal update workflow must feel as close as reasonably possible to ordinary automatically updated software.
## 13. Uninstallation
Provide a clean uninstall workflow.
It should:

* Remove LucidTab's scheduled update tasks.
* Remove installed files when appropriate.
* Remove temporary update data.
* Offer preservation or export of user preferences.
* Clearly explain how to remove the extension from Edge.
* Avoid affecting other browser extensions or browser data.

The entire product should remain easily reversible.
## 14. CI/CD
Set up GitHub Actions appropriately.
Continuous integration should include, where applicable:

* Dependency installation.
* Formatting verification.
* Linting.
* Type checking.
* Unit tests.
* Production builds.
* Manifest validation.
* Extension package validation.
* Relevant PowerShell script checks and tests.

The release pipeline should:

* Build from a clean environment.
* Produce deterministic or otherwise reproducible artifacts where practical.
* Package the extension correctly.
* Include installation and update utilities.
* Generate integrity verification metadata.
* Generate or publish appropriate release notes.
* Upload artifacts to GitHub Releases.

Use least-privilege GitHub Actions permissions.
Use a deliberate release mechanism rather than automatically distributing every experimental commit as a stable release.
Document the exact process for publishing subsequent versions.
## 15. Documentation and AI-agent maintainability
Documentation is a mandatory deliverable and should be created and maintained throughout development.
Include at minimum:
`README.md`

* Product overview.
* Feature descriptions.
* Screenshots.
* Installation instructions.
* Update instructions.
* Multi-computer installation.
* Development setup.
* Build commands.
* Contribution information.
* Known limitations.
* Links to other documentation.

`CLAUDE.md`
A clear operational guide for Claude Code and future AI development sessions.
Include:

* Project context.
* Product objectives.
* Development commands.
* Architectural conventions.
* Design standards.
* Testing requirements.
* Git practices.
* Release process.
* Important technical limitations.
* Instructions for maintaining existing functionality.

`AGENTS.md`
A tool-agnostic guide for AI coding agents.
Include:

* Repository structure.
* Development workflow.
* Coding conventions.
* Required validation steps.
* Expectations for autonomous development.
* Rules around security, privacy, permissions and releases.
* Documentation maintenance expectations.

Keep `AGENTS.md` and `CLAUDE.md` consistent and avoid unnecessary duplication or conflicting instructions.
`DESIGN.md`
Document the product's design system:

* Design philosophy.
* Visual identity.
* Typography.
* Color system.
* Spacing.
* Component design.
* Iconography.
* Motion.
* Dark and light modes.
* Visual presets.
* Accessibility.
* Design anti-patterns.

Future contributors should be able to implement new functionality without ruining the aesthetic coherence of the product.
`ARCHITECTURE.md`
Document:

* Technical stack and rationale.
* Application structure.
* Data flows.
* Extension architecture.
* Browser API integrations.
* Permission model.
* State management.
* Storage and synchronization.
* Caching.
* Error handling.
* Update architecture.
* Architectural trade-offs.

Additional documents
Create appropriately scoped documents such as:

* `CHANGELOG.md`
* `CONTRIBUTING.md`
* `SECURITY.md`
* `PRIVACY.md`
* `LICENSE`
* `docs/INSTALLATION.md`
* `docs/UPDATES.md`
* `docs/RELEASE.md`
* `docs/TESTING.md`

Add architectural decision records for consequential decisions if useful.
Maintain a concise record of known limitations and remaining work.
Do not create documentation simply to increase the file count. Every document should provide practical value and reflect the actual implementation.
Avoid excessive duplication between documents.
Ensure all documentation remains accurate when architecture or functionality changes.
## 16. Testing and quality assurance
Do not consider the project complete merely because it compiles.
Test the actual product thoroughly.
Functional testing
Verify:

* New tab replacement.
* Automatic website shortcuts.
* Manual shortcuts.
* Shortcut management.
* Search.
* Command palette.
* Browser integrations.
* Settings persistence.
* Settings migration.
* Theme changes.
* Background selection.
* Offline behavior.
* Weather failure handling.
* Keyboard interactions.
* Import and export.
* Installation.
* Update detection.
* Update application.
* Rollback.
* Uninstallation.

Use mocked browser APIs for automated tests where appropriate, but also test real Chromium extension behavior.
Visual testing
Use available browser automation and screenshot capabilities to inspect the rendered application.
Test both primary visual presets in:

* Light and dark environments.
* Multiple viewport sizes.
* Populated shortcut layouts.
* A large number of shortcuts.
* Settings interfaces.
* Search and command palette states.
* Loading and error states.

Evaluate:

* Typography.
* Spacing.
* Visual hierarchy.
* Alignment.
* Contrast.
* Animation.
* Icon consistency.
* Overflow.
* Responsiveness.
* Overall premium feel.

Do not rely solely on source-code inspection to assess design quality.
Iterate on the visual implementation until it looks genuinely polished.
Compatibility
Test real Microsoft Edge behavior when the environment permits.
If only Chrome or Chromium is available, perform compatible extension tests there and clearly document any Edge-specific behavior that remains unverified.
Do not falsely claim tests passed or functionality was verified if the necessary environment was unavailable.
## 17. Accessibility, privacy and security
Implement sensible accessibility standards:

* Keyboard accessibility.
* Appropriate semantic elements.
* Visible focus states.
* Accessible labels.
* Sufficient contrast.
* Reduced-motion support.
* Screen-reader compatibility where practical.

Privacy is important.
LucidTab must not contain:

* Advertising.
* Telemetry by default.
* Tracking.
* Sale or transmission of browsing data.
* Mandatory accounts.
* Unnecessary external requests.

Browsing history and bookmark processing must occur locally.
Clearly document requested permissions and any external services used for weather, search suggestions or background imagery.
Maintain a reasonable software supply-chain security posture.
## 18. Completion criteria
The project should be considered complete only when:

* LucidTab is a working Manifest V3 extension.
* The new tab interface feels genuinely premium.
* Both visual presets are fully implemented.
* Core automatic shortcut functionality works reliably.
* Manual shortcut management works.
* Search and the command palette work.
* Browser integrations have been verified where possible.
* Settings persist correctly.
* Synchronization behavior is implemented or its limitations honestly documented.
* Offline behavior is sensible.
* Installation is straightforward.
* The automatic update mechanism is implemented and tested.
* Uninstallation is supported.
* The GitHub repository exists and contains the source code.
* GitHub Actions workflows are configured.
* The application has a versioned release.
* Documentation is complete and accurate.
* Relevant tests pass.
* Visual inspection has been performed.
* No significant known bugs have been ignored.

Do not defer important required features to a hypothetical future version merely to finish sooner.
Where an unavoidable platform limitation exists, implement the best supported alternative and document it clearly.
## 19. Final delivery
At the end of the development session, provide a concise but informative completion report containing:

* GitHub repository URL.
* Release URL.
* Implemented functionality.
* Screenshots of the actual application.
* Installation instructions.
* How automatic updates work.
* How to install on another computer.
* How synchronization works.
* Test results.
* Known limitations.
* Any decisions that still require my input.
* Any manual steps I must perform.

Be honest about anything that is unfinished or unverified.
## 20. Final instruction
Begin immediately by inspecting the available environment, researching relevant browser-extension capabilities, and establishing a sensible implementation plan.
Then execute that plan autonomously.
Prioritize excellent design, real-world usability and maintainability over merely maximizing the number of implemented features.
Do not let this become another overengineered, generic-looking productivity application.
Build LucidTab as a product that I would genuinely prefer to use every single day over Microsoft's native new tab page.

## Addendum: documentation as the source of truth

Before writing any application code, persist all requirements from my original prompt into the repository's documentation so that no important context is lost during context compression or future development sessions.
Start by creating:

* `docs/PRODUCT_SPEC.md` — the complete product requirements, feature scope, constraints and acceptance criteria from my original prompt. Preserve all important details rather than oversummarizing.
* `CLAUDE.md` — persistent project context, working instructions, autonomy expectations and mandatory references to relevant documentation.
* `AGENTS.md` — equivalent instructions for other coding agents.
* `DESIGN.md` — the detailed design vision, visual requirements, inspirations and anti-patterns.
* `ARCHITECTURE.md` — initial architectural decisions, to be refined as development progresses.
* `docs/IMPLEMENTATION_PLAN.md` — a detailed, actionable implementation plan with milestones and completion criteria.
* `docs/PROGRESS.md` — a living record of completed work, current tasks, outstanding requirements, technical decisions and known issues.

Commit these documents before beginning implementation.
Keep the implementation plan and progress tracker updated at every significant milestone. Before any context compaction or session interruption, ensure they accurately reflect the current state of the project.
Explicitly instruct future agents in `CLAUDE.md` and `AGENTS.md` to consult these documents when resuming work.
The repository documentation must serve as the project's persistent source of truth. Do not rely on conversation memory to retain product requirements or important decisions.
Once this foundation is established, proceed autonomously with the original development brief without waiting for further approval.

## Addendum: owner feedback during development

**2026-12-24, campaign reference.** "Keep in mind i cant say i love the first page of the ad campaign site and
im not telling you to build exactly that. Its a bit too corny with all the emoji like things"

**2026-12-24, motion.** "I do love animations so dont at all skim on animations and motion"

**2026-12-24, visual direction.** Retain all existing work, including photographic backgrounds and related
functionality. Do not remove features, discard assets or unnecessarily redo completed implementation.

However, I envision LucidTab's primary and default visual identity as a premium, contemporary software
interface rather than a photography-centric new tab page.

Photographic backgrounds should remain an optional customization feature. The flagship visual preset
should instead emphasize original art direction, sophisticated typography, subtle textures, atmospheric
colors, tasteful abstract visual elements, refined animations and exceptionally well-designed interface
components.

Think of the polish and individuality of Linear, Raycast, Arc and Microsoft's Edge Year in Review
campaign, rather than conventional wallpaper-based new tab extensions.

The interface itself should be beautiful, not merely the background behind it.

**2026-12-24, brand and final audit.** Before declaring LucidTab complete, perform a comprehensive
requirement-by-requirement audit against my original product brief and the persistent product specification.
I notice that LucidTab seemingly still lacks a proper logo and recognizable brand identity, despite this being
an explicit requirement. Ensure the product has:

* An original, professionally designed, recognizable logo.
* A cohesive visual identity that suits the premium design direction.
* Proper extension icons in all required sizes.
* Consistent branding across the application, settings, documentation and GitHub repository.
* A polished GitHub README with actual application screenshots.

Do not simply generate a generic letter inside a gradient rounded square and call it a finished brand identity.
Also review the Git history and ensure completed work is organized into meaningful, descriptive commits. Commit
any outstanding work, but do not artificially inflate the commit count or unnecessarily rewrite existing history.
Most importantly, do not declare the project finished until you have audited all original requirements,
identified omissions, implemented missing functionality, visually inspected the result and verified the final
production build. Document the outcome of this audit and continue autonomously until the remaining requirements
are satisfied.

**2026-12-24, review of 1.0.1.** The owner's words:

> First the logo is mediocre at best - i get that its trying to be minimalistic but it just look like bugged out
> sections of circle even the first logo had a lot more meaning. The lucid theme has a very closely related problem with
> its sun like things and their jagged cut up sections randomly spaced out. The icons in the bottom right when you hover
> over them get smaller and almost instantly get big again and it looks buggy. The UI of the settings is A LITTLE complex
> especially on the look tab. The way you choose the specfific theme for lucid is a bit buggy cuz if you click one color
> and then click another one fast nothing happens as the first one is this applying (animation) and nothing happens if
> you dont wait a sec or two. On the atmospheric theme the way you choose a photo is very dumb - you literally have to
> click next until you find what you want and thats very dumb. Also the jovian tempest wallpaper is very low quality idk
> how you picked it and there are only 3-4 choices if you are going to include include a bit more (not 100 just 3 is very
> limited)

> Also another thing but thats more of a new feature - fluid video like animation background things kinda like wallpaper
> engine. Maybe include even something cool like interactive ones. For example one thing i can think of is where your
> mouse goes around it colorful smoke or jelly or whatever gets dug up by it

**2026-12-24, other browsers.** The owner's words:

> Could we make it accept most of the most major chromium browsers natively

> I dont want in to just "work" in other browsers. I want it to feel like it was built for all. Cuz for example right now
> we have buttons like "edge settings" which would be kinda ridicoulous to have if you are using it in chrome

**2026-12-25, next steps.** Offered five improvements, the owner chose an animation in the README, a short introduction
for new users, more living backgrounds with own colours, and a smoother installer. A Bulgarian version was not chosen.

**2026-12-25, freedom to improve.** "northern lights is kinda weird. Then start doing whatever you think can be better,
more customizable, nicer, premium whatever."

**2026-12-25, the repository.** "you can also spice up the repo a bit more. Make it more proper and legit.
Videos/animations/motion/interactive stuff and whatever just make it super proper."
