# What goes wrong on Angi, HomeAdvisor, Thumbtack and Taskrabbit

Research behind `/residence`, read on December 30–31, 2026.

## Short version

- **Contractors mostly complain about paying to be introduced.** Leads that don't answer or don't match, surprise charges, and contracts that cost money to leave.
- **Homeowners mostly complain about three things:** fees and refunds, bad or damaging work, and people who cancel or don't show up.
- **Both come from the same design.** The platform is paid for the introduction, not for finished work, so neither side can hold it to the result.
- The app therefore has no leads, no bidding and no platform fee. It has one known technician, one fixed price, and sign-off against a written list.

## What was read

The newest 40 published Better Business Bureau (BBB) complaints for each company, 160 in all, plus the 50 newest critical App Store reviews (20 from Taskrabbit's worker app, 10 each from the Taskrabbit, Thumbtack and Angi customer apps).

Limits to keep in mind:

- People complain when things go wrong. These counts show **what** goes wrong, not **how often**. The customer apps average 4.5 to 4.9 stars overall.
- One reader gave each complaint one main theme, from its opening 480–560 characters. Another reader would move some of them.
- Angi and HomeAdvisor are now one company, and many HomeAdvisor complaints are about Angi. The HomeAdvisor sample reaches back to August 2025; the others cover about three months or less.
- **None of these sources is specific to luxury homes.** Those needs are inferred and should be tested with real clients.

## Complaint counts

Six of the 160 could not be assigned to a side.

| Contractors (93) | Thumbtack | Taskrabbit | Angi | HomeAdvisor | Total |
|---|--:|--:|--:|--:|--:|
| Leads that are fake, silent or don't match | 14 | 0 | 5 | 15 | **34** |
| Unexpected or unauthorized charges, unpaid work | 7 | 1 | 3 | 7 | **18** |
| Contracts, auto-renewal, exit fees, sales promises | 0 | 0 | 7 | 9 | **16** |
| Account closed, hidden or misconfigured | 6 | 6 | 2 | 0 | **14** |
| Wrong profile, home address published, reputation | 1 | 0 | 5 | 5 | **11** |

| Homeowners (61) | Thumbtack | Taskrabbit | Angi | HomeAdvisor | Total |
|---|--:|--:|--:|--:|--:|
| Fees, cancellation charges, refunds | 0 | 15 | 4 | 1 | **20** |
| Poor work, damage or theft | 6 | 8 | 4 | 0 | **18** |
| No-show, late cancellation, abandoned job | 4 | 8 | 5 | 0 | **17** |
| Support, vetting, spam calls, other | 2 | 2 | 2 | 0 | **6** |

BBB profile figures:

| | Grade | Complaints, last 3 years | Last 12 months | Average customer review |
|---|---|--:|--:|--:|
| [Thumbtack](https://www.bbb.org/us/ca/san-francisco/profile/internet-service/thumbtack-inc-1116-367066) | A | 890 | 236 | 1.09 |
| [Taskrabbit](https://www.bbb.org/us/ga/roswell/profile/handyman/taskrabbit-inc-0443-91843236) | F | 396 | 172 | 1.02 |
| [Angi](https://www.bbb.org/us/in/indianapolis/profile/contractor-referral/angi-0382-3041007) | A+ | 1,676 | 368 | 1.93 |
| [HomeAdvisor](https://www.bbb.org/us/co/denver/profile/contractor-referral/homeadvisor-1296-1000106395) | A+ | 145 | 23 | 4.55 |

BBB says customer reviews don't count toward its letter grade.

The contractor complaints have regulatory history. In 2023 the [FTC ordered HomeAdvisor](https://www.ftc.gov/news-events/news/press-releases/2023/04/ftc-approves-final-order-against-homeadvisor-inc-deceptively-marketing-its-leads-home-improvement) to pay up to $7.2 million over claims about its leads. It was a consent order, with no admission.

## From complaint to rule

"Enforced" means the code refuses to do otherwise and a test covers it.

| Reported by reviewers | What the app does | State |
|---|---|---|
| A $61.59 "Trust & Support" fee on $167.25 of labor | One fixed total, itemized, before booking. No platform fee line exists | Enforced |
| Price raised after arrival | A change needs a reason and a price, and adds nothing unless the owner approves | Enforced |
| Deposits paid, work never done | No deposit. Nothing is due until sign-off | Enforced |
| Crooked, leaking or half-finished work | "Finished means" list agreed with the price; a photo of each item before the job can be marked done | Enforced |
| Claim refused because the 30-day limit passed | An item can be sent back at any time, including after sign-off | Enforced; the time limit is a business decision |
| Cancelled four minutes before the start | Named technician, 30 or 60 minute window, lateness recorded | Lateness recorded; no remedy defined |
| Personal details sold to callers | Requests go to one technician | By design; needs a server to guarantee |
| Entry details and house rules re-explained every visit | Home record; entry notes open an hour before and close when finished | Rule tested; needs a server to guarantee |
| Contractors charged for dead leads | No lead, bid or subscription charge | By design |
| Contractors squeezed on scope | Written scope, and a paid way to raise what they find | Enforced |

## California license limit

Under [Business and Professions Code 7048](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=BPC&sectionNum=7048), unlicensed work is allowed only if labor and materials for the whole project total **less than $1,000**, no building permit is needed, it isn't part of a larger project, and nobody is paid to help. Splitting a job to get under the limit doesn't count. [Section 7027.2](https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=BPC&sectionNum=7027.2) requires unlicensed people to say so when they advertise.

Until a license number is set in `lib/residence/config.ts`, the app refuses to quote work outside those limits, including through a change order. This is a reading of the statute, not legal advice.

## Local competition

From the [San Francisco Standard, June 2026](https://sfstandard.com/2026/06/28/handyman-as-a-service/):

- **Honey Homes:** about 4,000 subscribers and over 100 full-time handymen. Its middle plan is $3,500 a year for 35 hours.
- **Casa:** $199 a month, $27 million raised.
- **JonnyDo:** run by general contractors, so it can take jobs over $1,000.

"Handyman subscription" is a crowded and funded position. The opening for Precision is narrower: the same skilled person every time, who knows the house, with a fixed price and proof of finish.

## Before real clients use it

1. Accounts and a server. Today both roles share one browser, so nothing is private.
2. Payment, taken only after sign-off.
3. Text or email alerts when it's someone's turn.
4. Written policies for lateness, cancellation, damage claims and how long repairs are covered.
