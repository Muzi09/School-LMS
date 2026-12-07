# School-LMS decisions — permissions, settings, screens and timetable

Living discussion record · 30 November 2026. These are product decisions and proposals. Current code differs in the places noted below.

## Implementation status

The first milestone is implemented locally: the Principal can grant and revoke staff access on web and mobile. Server checks apply on the next request; reactivated staff return to baseline. Live, Class-wise, Teacher-wise and Today's Schedule on web and mobile use the latest published edition. Only the web editor shows draft edits. Before first publication, viewers show an empty state. Manage School now counts required class-teacher and subject-teacher assignments. The draft lists missing assignments, unfilled teaching periods and lesson conflicts. Publication requires 100% school completion and a valid timetable. Web and mobile Manage Staff now preview the impact of account deactivation, working-hour changes and wing removal. Scheduled start dates and warnings for other configuration changes are pending. Production migration and rollout are pending.

Antigravity verified the publication API and the full Manage School flow in Chrome with synthetic data. Unassigning the Maths teacher in the browser showed 75%, flagged Monday Maths and disabled Publish. Reassigning the teacher restored 100%, cleared the warning and enabled Publish. After publication, Classwise showed the replacement. The previous edition stayed visible until the replacement was published. A missing class teacher also blocked publication.

## Permissions and settings

The goal from the first discussion is to let the Principal delegate everyday work and keep school-wide configuration under Principal control. The proposed design uses one set of permissions for web, Android and iOS. The backend checks each action for that school. Each app shows the tools it supports. Future modules can add permissions with explicit defaults.

- All active staff, including office staff, see My School (read-only structure, subjects and teachers) and every wing, class and teacher’s published timetable, including upcoming editions.
- The Principal grants access one person at a time on web or mobile. Timetable levels are school-wide: View only → Print and export → Full management including publish. The extra timetable tools are web-only.
- Manage School is Principal-only. The Principal can assign or unassign class and subject teachers on web or mobile. Other school configuration is web-only. If a teacher is missing in the timetable, only the Principal gets the Manage School link.
- Manage Staff is a separate web/mobile grant, initially off. Delegates can invite, edit, change staff sign-in email, deactivate and reactivate staff. Only the Principal controls grants and the Principal’s account. Existing staff at launch, new staff and reactivated staff start at baseline.
- **First activation.** Web and mobile Staff Access show invited staff as **Pending Activation**. The Principal can prepare or revise grants before setup. First sign-in uses those grants, or baseline if none were prepared.
- **Deactivation and return.** Deactivation clears every extra grant immediately, including grants prepared before first login. Deactivated accounts are excluded from Staff Access. Reactivation starts at View only with Manage Staff off. Deactivation preserves the timetable and flags upcoming lessons for Principal resolution.
- Manage Students is Principal-only on web and hidden on mobile. Student delegation is deferred. Chat, group creation and broadcasts are outside this permissions release.

## Web and mobile screens

- **Staff access, both platforms.** The Principal selects one person, sees baseline access, sets their timetable level and switches Manage Staff on or off. Manage Staff delegates cannot grant permissions. Manage Staff workflows should be available on both platforms.
- **Web after login.** Principal and staff land on Home with Live. Teachers also see Today’s Schedule. The timetable viewer offers Refresh, Live/Class-wise/Teacher-wise and wing selection. Level 1 adds print/export. Level 2 also adds assignment, subject groups, bell timings, creating and switching timetables, and publishing. One timetable team covers the school.
- **Mobile after login.** Home shows role-specific icons. Live is separate from Class-wise/Teacher-wise browsing. Teachers get Today’s Schedule from the timetable, using the Sharp mobile teacher home as the design reference. Mobile timetable views are read-only, including for the Principal.
- **My School, both platforms.** All active staff can browse wings → classes → sections, subjects, class teachers and subject teachers. No individual visibility switch. On a missing-teacher message, staff see what the Principal needs to fix.

## Timetable decisions

- **Manage School completion.** Show a percentage plus the exact missing assignments. Proposed counting rule: one required class-teacher assignment per active section and one teacher assignment per required teaching subject in that section, including required teaching groups where applicable. Count each requirement once. Unsupervised Free and breaks are excluded. With no sections, show “Set up your first section”. Missing structural setup must be flagged before showing 100%.
- **Publication requires 100% Manage School completion.** Every active class needs a class teacher for each section, and every required teaching subject needs an assigned teacher. Even one missing class teacher blocks a new publication, including when all lessons are staffed. Drafts can still be saved. If setup becomes incomplete after publication, keep the current edition visible and flag the issue immediately. Timetable conflict checks still apply at 100%.

- Publish now or choose a start date. Staff may preview the upcoming edition. Live and Today’s Schedule follow the edition in effect. Before the first edition, show an empty state or its scheduled start date.
- A blank teaching slot is Unassigned and blocks publication. Explicit Free is complete. Both bell setup and the assignment modal should offer a period type and custom name. Bell setup covers its assigned days/sections. A single assignment can mark just one section’s weekday and period Free.
- **One full publication on the web.** Even a single valid change waits for Publish, including a teacher assignment saved on mobile. Editors see the draft. Staff Live, Class-wise, Teacher-wise, Today’s Schedule, print and export all follow the applicable published edition. There is no separate mobile or teacher-only publication.
- **Supervised Free.** For a free period that a teacher must cover, configure “Free” in Manage School, assign a teacher and schedule it in the timetable. Manage Staff supplies the teacher’s staff details and working hours. The precise screen for assigning that teacher is still to clarify.
- **Staff hours.** Save corrected in/out times, including multiple shifts. Identify affected lessons and recheck at publication. A lesson must fit wholly inside one shift. A draft with unresolved conflicts waits while the current edition stays visible.
- **Immediate warnings.** When a change anywhere makes a published lesson incomplete or impossible, show a warning on that lesson immediately. Keep the published lesson details until the replacement edition takes effect. Issues confined to a draft appear immediately in the editor.
- **Timetable is the place to resolve issues.** Show the affected lesson, reason and permitted fix. A scheduled teaching subject with no assigned teacher for that section is incomplete and blocks publication. A double-booking or lesson outside working hours is a conflict and also blocks publication. Unsupervised Free needs no teacher. Only the Principal can grant the missing subject assignment or settle a deactivation.

## Current gaps and proposed handling

- Local code saves the latest Live snapshot and overwrites it on republication. Working grids can show drafts. Activation is separate. Bell changes can retain matching periods or displace lessons. Removing a subject teacher keeps ordinary lessons but can leave the former teacher on Live; grouped lessons follow a different path. Publish checks overlaps and invalid bell placements but allows missing teachers, blank slots and even zero lessons. Mobile timetable views use local data. Deployed behavior has not been verified.
- Proposed: all staff views and official exports use the same publication. Keep old editions. Draft edits can be incomplete. Flag clashes, missing teachers, displaced lessons and lessons outside a full working shift. Block a new publication until resolved.
- Recheck affected current, upcoming and draft lessons after changes to staff hours, status, eligibility, wings, school structure, subjects, grouped teaching or rooms. Keep past lessons intact.
- Before implementation, reconcile today’s platform Admin permissions and staff student-view access with the Principal-only rules. Apply grants to direct links and backend requests as well as menus. Keep a record of grants and revocations.

## Impact warnings and next steps

Before saving an affected change, show what will happen. After saving, list unresolved issues on Timetable. Name the edition, section, lesson, day/time, consequence and available fix where relevant. Use actual affected records. Examples below are illustrative.

- **Staff hours, split shifts, deactivation, academic status or wing eligibility.** List affected duties, groups and lessons. Example: “5B Maths ends at 12:30. Ayesha’s new shift ends at 12:00.” For deactivation, identify duties requiring Principal reassignment.
- **Subject teacher assigned, replaced or removed.** Show lessons gaining or losing a teacher and any overlaps. Check groups individually. Example: “The replacement is already teaching 6A during 5B Maths on Monday.”
- **Subject removed, split, merged or taught in parallel.** Keep displaced lessons available for repair. Example: “Friday’s 5B Science lesson needs a subject group after this split.”
- **Section added or removed, class moved, or shared subjects changed.** List missing lessons, affected bell times and teacher eligibility. Example: “5B moves to Senior Wing. Its assigned Maths teacher does not teach in that wing.”
- **Section or subject room changed.** Identify affected lessons and outputs. Flag overlapping bookings if the school requires exclusive rooms. Example: “After the next publication, Friday’s 5B Science lesson and its printout will show Lab 2.”
- **Class teacher, names or display order.** A vacancy lowers school completion and blocks publication: “5B needs a class teacher before you can publish.” Spelling and order changes need ordinary save feedback only; they do not displace lessons.

## Handoff for the next chat

Start with this file. The changes are in the local School-LMS workspace. Antigravity is the agreed independent verifier. Use scripts/verify-with-antigravity.ps1 for handoffs and synthetic school data for verification.

In web Manage Staff, open Edit Staff Member. Deactivation always opens a review. Edits that newly affect teaching duties or lessons show the class, subject, weekday, time, timetable and reason where applicable. The user can return to editing or confirm. The latest published lessons stay visible until republication.

On 30 November 2026, Antigravity reran the focused backend impact test after the database join fix. One test passed and five were deselected. The full frontend TypeScript check also passed.

Next, have Antigravity verify deactivation, shorter hours and wing removal in web and mobile Manage Staff using synthetic data. Check the exact classes and lessons shown, cancel once to confirm the edit is discarded, then confirm and check the draft against the still-published timetable. Advance warnings outside Manage Staff and production rollout remain open.
