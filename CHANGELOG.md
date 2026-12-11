# Changelog

## v0.24 - Firm statements, simpler sales desk, new markets, real estate depth
- **Investor flows.** New ledger of every deposit and withdrawal. The Investors tab has an "Investor money in and out" table (last 30 days, quarter, 12 months, since launch: new investors, money added by existing investors, redemptions, net flow) with recent activity, and the fund Overview has a short summary. Older saves are seeded from current investors, so earlier add-ons and redemptions are not shown.
- **Fix: large-investor offers.** The offer is capped at the room the fund really has, and no longer appears when there is none, so the amount offered is the amount invested.
- **Fix: "Saved" in the year review** no longer shows values like −1906%. It says "Spent more than earned".
- **Fix: full fund warning.** At 97% of capacity the alert is amber and explains that your own stake counts toward capacity.
- Removed nine duplicate function definitions from shell.js (the later copies were always the ones running).
- **No deaths before 75.** Your character can no longer die before age 75 (was 55). The risk curve is unchanged from there, about 2.9% a year at 75 and doubling every 7 years. Other people in the world already could not die before 78.
- **Fix: fund "Since launch" covered only 10 years.** The table used the last 120 months of history, so after a decade the index and your fund were both measured over a rolling 10-year window. Since launch now spans the whole life of the fund (the index from its launch level, your return from a running total). Older saves estimate your net return from NAV less management fees.
- **Firm audit and itemised statements.** Every month the firm now produces a statement: management fees, performance fees, other income, then owner pay, salaries, marketing, commissions, retainers, rent, interest and other costs, with opening and closing cash reconciled. An Audit card explains "profitable on paper but losing money": the old "profit at today's size" ignored owner pay, marketing, commissions and retainers, and fees owed by a fully invested fund can pile up unpaid. CSV download included.
- **Sales desk reworked.** Pitching never stops until you close the fund to outside money. The desk also upsells existing investors who have room. One budget setting, plain-language results.
- **Fund launch screen redesigned** into clear steps with summary and checks.
- **Markets.** Index fund (MCX), sector and broad ETFs, bonds, gold, oil, real estate ETF, and crypto (trades every day, hack risk, optional cold storage). Options: buy calls and puts, sell covered calls and cash-secured puts, cash-settled at expiry. Personal account only. Uses its own random stream so old seeds do not shift.
- **Real estate.** Eight property kinds (houses, apartments, retail, office, industrial, storage, mixed-use), lease terms and NNN reimbursements, loan types (30/15-year fixed, 5/1 ARM, interest-only with balloon), PMI, debt-service-coverage lending for commercial, inspections, refinance with cash out, renovation projects, development (land, approval, construction draws, overruns), rent control, regional cap rates tied to interest rates, depreciation, annual rental tax with loss carryforward, depreciation recapture on sale. New screens: Portfolio, Find deals, Develop, Statements, Markets. Monthly per-property statements with CSV.
- Fixed: setting rent or evicting no longer advances the calendar a day.
- Saves from v0.13 on load unchanged; new fields are created lazily.

## v0.23.2 - Playtest readiness (includes v0.23.1)
- `crash.js` loads first. Any uncaught error, failed script load, or out-of-date file shows a "Something broke" screen with Reload, Copy report, and Download my save buttons.
- Footer "Report a problem" link opens the same report form at any time.
- Script tags carry `?v=0.23.1` so returning players never mix old and new files. Bump this string every release.
- "Send to developer" button posts the message, optional email and report (never the save) to the Formspree form `FEEDBACK_ENDPOINT` in `crash.js`.
- Added PLAYTEST.md (hosting steps and tester message).

## v0.23 delegation, private funds and the end of the story

Fund pipeline
- Fixed: sending one pitch could trigger every waiting lead, because a day passed and the sales team's auto-pitch swept the list. Pitching is now instant, one prospect at a time, and the sales team follows explicit limits.
- Fundraising now opens with the pipeline: leads and investors ready to talk sit at the top, followed by pitches awaiting answers, follow-ups and a collapsed history. Each lead shows how long until it goes cold. A "Pitch all" button handles the whole list in one confirmed step.
- Sales desk (new): once you hire sales staff you can hand pitching over. Set a monthly pitch cap, a minimum ticket, a monthly marketing budget and a capacity level where pitching stops. The desk reports each month on leads, pitches, spend and wins.
- More ways to build a pipeline, none of them one-offs: investor referrals, webinars, media, an investor day, a placement agent (1.5% of what they raise) and ongoing retainers (a monthly market letter, a PR firm). The deck and rating now expire and can be refreshed. Campaign costs grow with the size of the fund. The desk skips campaigns when the pipeline is already full.
- The pitch card now shows this year against the market (and the last 12 months early in the year), not the whole-life return.
- Investor appeal is rebalanced: it leans on this year and the last 12 months, large institutions also weigh a 36 month record, an early bad stretch fades (it can no longer sink appeal forever), the deck and rating decay, and your own money in the fund adds a little.

Team and auto-invest
- Analysts cover two sectors and senior analysts four, assigned automatically as you hire or let people go. Manual assignment is still available and clearly marked.
- Analysts now help every fund strategy: stocks they rate Underweight are skipped, research strategies lean on covered sectors and use a stronger edge. A research desk summary shows coverage and quality.
- Auto-invest churn: positions are only trimmed or topped up when they drift about 30% from target, the ranking buffer is wider, and liquidity retries stop after five days. The strategy screen explains the cadence.
- Trades are instant and limited by each stock's daily volume, which resets every day, instead of costing a day each.

Owner pay and closing
- Your pay: the firm can pay you a monthly salary taxed as wages, with a 75-day cash cushion. Distributions from the firm are taxed at about 22% above what you put in; withdrawing gains on your fund stake is taxed at 15%. Money you put in comes back tax-free.
- Close the fund: a preview shows what is realised, what investors get, what you keep after tax and the reputation effect, then winds the fund up. You can launch another later. Businesses can be closed the same way.
- Platform tiers beyond $5B: Multi-strategy house ($50B) and Global franchise ($1T). At the top the capacity warning now tells you to close to new money, not to upgrade.

Private markets
- New private funds: venture, growth, buyout, private credit, real estate and infrastructure. Commit an amount, 10% is called now and the rest over two to four years, NAV marks with a J-curve, distributions and tax follow, and the fund winds up after 6 to 12 years. Manager quality is hidden until due diligence, missed calls are penalised, and stakes can be sold early on the secondary market at a discount. Your fund can invest too, with exposure limits, warnings and capital-call planning.
- Direct start-up deals let you take 25%, 50%, 75% or 100% of the round, and bigger funds see more deal flow.

Time and life
- Time rule made consistent: decisions you make alone are instant (trades, transfers, settings, repayments, rent, business choices). Anything that needs other people or paperwork takes the days it says, with a notice.
- The story now ends: you can retire any time, and from 55 there is a growing risk of death that health insurance, checkups and a good mood reduce. Estate tax is 40% above about $13M (25% with a trust). A legacy screen scores wealth, reputation, relationships, milestones and giving, and offers a new life. Time stops after the end.
- Life events scale with wealth. Small bills fade as you grow and are paid quietly when trivial, events come less often the richer you are, similar events are spaced out, and about 25 new events arrive for people with money, property, funds and age: loans to friends, galas, audits, remodels, auctions, estate planning, lawsuits, security scares, side letters, trading errors, cyber attacks, firm buyouts and more. Bills and windfalls draw from large pools of variations.


## v0.22 balance, themes and depth

Fund performance
- The fund is no longer judged only on its whole life. The overview shows this year (YTD), last 12 months and since launch, each against the index. Investor appeal now weights the last 12 months at 65% and the full record at 35%, so one bad early year does not pin a fund down forever.

Market themes (new)
- Multi-month stories now shape sectors: Technology boom (and its unwind), Credit crunch, Energy price shock, Health emergency, Trade war and Productivity boom. Each builds, turns and ends, nudges sector growth, momentum, stress and the macro picture, may cause a short selloff, and posts news and a message. The News and World pages show the current theme and recent ones. Ten-year index outcomes now median about 2.1x (range 0.65x to 4.9x).

Risk and protection (new)
- Stress tests on your portfolio and your fund: market fall, Technology sell-off, rates up, credit crunch, energy spike and recession, estimated from each holding's beta, sector and valuation.
- Insurance on the Lifestyle page: health insurance (medical bills cost about a fifth) and home or renters insurance (storm claims need a policy). Premiums are part of daily living costs.

Interface
- The fund overview has one risk card instead of two overlapping track record cards.

## v0.21 realism, honest returns and a UI pass

Pipeline and reminders
- The fund pipeline now tells you things. A Funds badge and a Fundraising tab badge count new leads and investors ready to talk again, and the dashboard action center lists them. Investors who asked you to come back later send a message when their date arrives. Leads that go cold are announced instead of vanishing. The sales team's monthly message names the new prospects.
- Job offers and private deals send a reminder three days before they expire. New fund staff send a message when they finish settling in.

Fees
- Changing fees always says what happened. Values outside 0 to 3% (management) or 0 to 30% (performance) are refused with the limit named instead of being clamped quietly, an unchanged form says so, and a success shows a notice. Fields accept any decimal and show their limits.

Names
- Duplicate names are gone. Investors, prospects, staff, company names and the 240 people in the world are checked for uniqueness when created, and old saves with duplicate investors are renamed on load. Name pools are about three times larger (first names, surnames, investor firms).

Fixes
- Tickers look like tickers: two to four letters derived from the company name (FOXG, KEST, NOV) instead of C001. Older saves are converted on load, including open orders and trade history.
- Returns no longer count deposits as profit. The strategy results card and the new portfolio use a time-weighted return on what is invested, with purchases, sales and takeovers treated as flows. Profit in dollars is shown separately.
- Money moves cleanly between your checking, the firm and your fund stake. One Move money form handles all six directions, each checked for source, destination and untouched balances. Fund-to-firm and firm-to-fund were missing before; the old form also clipped its fields.
- You cannot run a fund and hold a job. Launching needs you to resign first, applying and accepting offers are refused while a fund exists, and an older save with both resigns you with a message.

Portfolio
- Rebuilt: invested value, open gain, return on investments versus the index, a wealth allocation bar, holdings with price and daily change, tax status (short term or long term, with days until long term), sector mix, realized results and carry-forward losses.

Fund realism
- Track record and risk: return, annualized return, volatility, worst drop, Sharpe ratio, beta, alpha, hit rate and up and down capture, all after fees and against the index.
- League table: sixteen named peer funds with styles, betas and alpha, deterministic from the world seed. Your rank over the last twelve months moves investor mood and reputation twice a year (top quartile up, bottom quartile down).
- Two new fund events: a regulatory examination (outside counsel or handle it yourself, with a compliance officer lowering the risk) and a rival poaching one of your staff.

World
- US market holidays: New Year, MLK, Presidents, Good Friday, Memorial, Juneteenth, Independence, Labor, Thanksgiving and Christmas, observed on the nearest weekday. Trading, limit orders and auto-invest respect them, and the header names the holiday.

Interface
- Numbers in tables no longer break across lines. Profile and Education are rebuilt as cards. Duplicate page headings are demoted. The Inbox and trading terminal no longer overflow on a phone. Forms use a shared stacked layout.

## v0.20 audit fixes: economy, saves, market, fund and polish

Saves
- Saving no longer fails silently. If browser storage is full the game trims old news and history, retries, and shows a red banner with an export prompt if it still cannot save. A save that cannot be read is kept as `marketcap-v13-corrupt` instead of being overwritten.
- Saves are about 25% smaller (numbers are rounded when written). Profile shows the current save size.

Economy
- Living costs are real. Adults who work and still live with family pay a household contribution (food, housing share, transport, utilities, health), larger from age 26. Independent living costs more for food, transport, utilities and health cover. A saver on $100K now keeps about half instead of three quarters.
- Taxes are progressive: federal brackets with a standard deduction (scaled by cost of living), a 4% state tax, Social Security up to a wage base and Medicare. Capital gains are taxed on sale (15% long term, 24% short term, with loss carry-forward) and dividends at 15%. Takeover cash is taxed as a gain.
- Pay statements no longer bury the inbox. They arrive already read and are trimmed first when the inbox is full. Birthday mail is gone; a family gift is mailed only when one arrives.
- Annual performance reviews: strong, solid, flat or poor, with raises of 1.5% to 11%, warnings, and layoffs with severance (more likely in a weak labor market).

Market
- Regimes: recessions are shorter and no longer repeat themselves, expansions last longer, and each regime has its own length. Recessions are now about 8% of days instead of 29%. Ten-year index outcomes run roughly 1.2x to 7x with a median near 2.5x, instead of 0.8x to 7.3x with a quarter of worlds losing money.
- Rare liquidity shocks: a brief broad selloff a few times a decade.
- Corporate actions: companies can be acquired at a premium (holders are paid in cash, and the fund too), distressed companies can go bankrupt (holders are wiped out), and new listings keep arriving, so the universe turns over.
- Profit margins mean-revert, so quality no longer wins forever. A small volatility drag removes a free premium from daily rebalanced averages. Cap-weighted index drift is lower.
- Strategies versus the index (10 seed runs): value, growth, blend and dividend land at or below the index, quality leads modestly.

Fund
- Firm runway: Overview shows annual burn and days of runway. A mail warns at 60 days. If salaries go unpaid for two months, staff walk out.
- Trading costs rise with fund size (price impact up to four times at $80M of assets), shown as a warning.
- Growth plan checklist for small funds.
- Strategy results card: account change versus the index since the strategy started, trades made, and assistant fees.

People and events
- New events: a parent needs help, a family milestone, coffee with a coworker. The dashboard suggests meeting people when you know few.

Research terminal
- Custom screens with nine filters, saved by name and reloaded in one click.
- Notes and price alerts for each company. Alerts are mailed once.

UI and code
- Native alert dialogs now appear as in-app notices.
- Dead duplicate functions removed from ui.js.
- Lifestyle page shows what the next tier of each category adds to satisfaction and costs.
- Accessibility: labels on icon buttons, chart descriptions, current page marker in the nav, keyboard activation, modal focus trap and focus restore.

## v0.19 market calibration

- Fixed a market flaw that made simple screens beat the index by a huge margin. Prices were pulled back toward fair value about 15 times too hard, so any strategy that bought the cheapest P/E names harvested a free re-rating. The pull is now gentle and capped (0.02% of the gap a day, at most 0.02% a day).
- Headless 10 seed runs over two years, from year three: index about +33%, value +30%, growth +33%, blend +27%, dividend +27%, quality +52% (it owns real profit growth). Before: value +145%, blend +89%, growth +63%.
- Fundamentals still matter through earnings and sector news, and the index return stays healthy. Saves and tests are unaffected.

## v0.18 the trading terminal, fund staff and auto-invest

Trading terminal (Markets and the fund's Trading tab)
- One terminal for both accounts. Switch between You and your fund without leaving the page.
- A screener on the left: search, sector filter, one-click screens (Watchlist, Held, Gainers, Losers, Value, Growth, Income, Momentum, Quality, Low vol, Small and Large cap), sortable columns and a Held view with shares, value and P/L.
- Research and trading on the right, without leaving the list: chart, key stats, 52-week and analyst range bars, financials with earnings history, valuation against sector and market with a style profile, ownership, peers and company news. The fund also shows its own team's house view.
- A real order ticket: market or limit, sized by shares, dollars, percent of cash or position, or target portfolio weight. It shows cost, spread and impact, position and cash after, and the daily liquidity limit, with a clear reason when an order cannot be placed. Limit orders work for the fund too.
- Trades no longer advance a day. Build a portfolio in one sitting. Positions and open orders sit under the terminal.

Auto-invest
- Strategies: index tracker, dividend income, momentum, low volatility, value, growth, quality and a multi-factor blend. Set the number of holdings, the maximum weight, the cash to keep and how often to rebalance, preview the exact trades, then turn it on.
- Existing positions are left alone unless you choose otherwise. Liquidity limits are respected, so large rebalances continue over several days.
- Your account uses an investing assistant (about 0.3% a year, billed monthly, with a minimum) and needs knowledge for research strategies. The fund trades itself, keeps enough cash for pending redemptions, and research strategies only use sectors your analysts cover.

Fund staff
- Hire analysts, senior analysts, traders, sales and investor relations, a head of distribution and a compliance officer. Salaries come out of the firm, new hires take 30 days to settle in, and the platform tier caps the number of desks.
- Analysts cover sectors you assign. Coverage unlocks research strategies, sharpens their picks and produces a house view and monthly ideas. Traders cut spread and impact on fund trades. Sales staff find and pitch investors and keep current investors informed, with a small commission. Funds above $25M need compliance or investors grow uneasy and institutions stay away.

Also: Limit orders for the fund, new mail for hires, leads and strategy pauses, and a wider page layout when you trade.

## v0.17 contacts, introductions and the fund business

Fixes and simplifications
- Odd jobs no longer vanish while you are a student. They are available any day, at half pay on class days.
- Birthdays no longer create mail, alerts or penalties. Relationships are optional: friends fade to a floor but are never lost, and the "drifting apart", "lost touch" and "marriage strain" messages are gone.

Contacts have lives
- Everyone in your circle has an occupation, employer, region and net worth. Public figures use their real profile from the world.
- What you can see depends on the bond: below 20 only occupation and employer; 20 a net worth range; 40 exact net worth and any ownership stake in their company; 60 the people they know and how likely each is to take an introduction.
- A new "Ask about a job" action uses the contact's employer. Family and friends, and rarely your own contacts, can also offer help in a life event ("X can get you in the door").

Introductions with follow-through
- Requesting an introduction to a public figure is a cold approach. Most decline, with a reason and a cooldown; a few accept.
- An accepted request creates a contact and schedules a short call a few days later. The call is a decision: ask for advice, pitch yourself for a role there, ask about investing, pitch your fund, or just build rapport. Outcomes can include a mentor, an introduction onward, or a job offer.
- Introductions through a contact (from their network list) use the same call.

The fund is now a business
- Launch with a name, style, seed capital, working capital and fees. A separate firm holds its own cash, earns the fees and pays the costs.
- Fees are real: a daily management fee and a quarterly performance fee with a high-water mark, charged by cancelling investor units. You can change both at any time; raising them makes investors unhappy.
- Investors: friends and family, angels, wealthy individuals, family offices, endowments, funds of funds and pensions. Each has size ranges and entry requirements (track record, assets and team). They commit part of what they could, may ask for more time, or pass for a stated reason.
- Marketing: ask your network, cold letters, conferences, a pitch deck, third-party due diligence and an institutional roadshow. Pitch your own connections directly.
- Investor mood moves with performance versus the index, fees, concentration and idle cash. Unhappy investors give notice and redeem at quarter end; if the fund cannot pay, the redemption is gated and mood falls.
- Team tiers (solo, boutique, institutional, global) set capacity and running costs. Annual audit, investor calls and large investor offers add decisions.
- A native trading desk replaces the old Markets toggle: search and filter, a ticket with quote and impact, max buy and sell, an index sleeve, a raise-cash tool and a positions table.
- Old fund saves migrate: outside units become an investor called "Early supporters".

## v0.16 people and daily life

Time
- Auto-play is gone. Time only moves with +1 day, +1 week and +1 month (keys D, W, M). Weekly and monthly jumps stop early when a job offer or a life decision arrives.
- After time passes, one Updates window lists every new message, most urgent first, with links to read it or open the person it is about. Raises, introductions, birthdays, paydays, milestones and warnings all appear there.
- Life events are real decisions. The window cannot be dismissed, nothing can pass time until you choose, and the outcome is shown before you continue. Unaffordable options are disabled and at least one option is always available.

People and reputation
- New People page with a circle of family, friends, a partner, coworkers, mentors and network contacts. Each person has a bond (0 to 100), a personality, a birthday and a history.
- Actions: call, coffee, dinner, gifts, visits, date nights, giving money, asking for advice, referrals and introductions. Costs come from your cash and savings, show in Cash flow as Social, and have cooldowns.
- Relationships fade without contact. Family never falls below a floor; friends, coworkers and contacts can be lost. Missed birthdays hurt.
- Partners: meet someone, make it official, move in together (rent drops 40%), propose, and plan a courthouse, small or big wedding. Neglect can end a relationship.
- Work: a manager and a coworker appear with each job. Your manager's opinion changes your raise odds. Mentors raise your knowledge over time.
- Meet people: networking events, club nights, volunteering, alumni mixers and a dating app, with costs and cooldowns.
- Reputation now has two sides: professional reputation (tiers from Unknown to Renowned) and character (Shady to Beyond reproach). Every change is logged with its cause, and the Reputation tab explains what each one does: hiring chances, raise odds, referrals and deal access.
- Referrals add hiring chances for 45 days. Introductions create new contacts and strengthen your deal network.
- Seven new milestones for relationships and reputation (48 in total).

Life
- About 40 new life events, so there are now about 60: parking and speeding tickets, jury duty, a lost wallet, appliance breakdowns, utility spikes, the flu, a pet (and vet bills), gym deals, noisy neighbors, garage sales, scams and fraud alerts, conferences, leading projects, recruiter calls, layoff rumors, coworker conflict, rumors, speaking invitations, viral posts, friends asking for investing advice, family asking for money, helping a friend move, concerts, anniversaries, arguments, mentors, old friends, introductions, family reunions, property tax and storm damage for owners, vacations, charity drives, investment clubs and performance reviews.
- Calendar events: tax season every April (refund or balance due, with an optional payment plan), the holidays every December, and your own birthday with a gift from your parents when you are young.
- Events are spaced 22 to 61 days apart and repeats are down-weighted.
- The header shows days until payday.

Money and property
- The MCX index fund now appears in Portfolio, with the same invest and sell controls as Banking, and is counted in other assets.
- Real Estate is split into Overview, Buy a home, Invest and Markets. Buying a home to live in and buying an investment are separate lists with a clear banner, fixed purpose, size and cost details, and an explicit confirmation that states whether you will live there.
- Homes show bedrooms, bathrooms and size. Investments show yield, cap rate and cash needed. A filter shows only what you can qualify for.
- The Inbox has a People category and shows a profile button on messages about a person.

Fixes
- Event random draws are re-entrant so nested event code cannot replay the same numbers.

## v0.15 deeper overhaul

Money
- Credit score (300 to 850) built from payment history, file age, experience and how much you owe against your income. It sets loan rates and limits. A late payment costs about 55 points and fades over time.
- Personal and student loans now have monthly minimum payments, due on the 15th of each 30-day cycle. Missing one sends a notice and dents your score. Student payments are deferred while you study.
- MCX index fund: buy the whole market in one click (0.05% fee), with quarterly dividends.
- Payday automation: keep a cash buffer, then pay down debt, invest a share of each paycheck and sweep the rest to savings.
- New Banking page with accounts, loans and due dates, the index fund, a credit gauge and automation.
- New Cash flow page: monthly money in and out by category, savings rate, passive coverage and a 6M to 5Y bar chart. A ledger records salary, dividends, interest, rent, fund fees, housing, living costs, property costs, lifestyle and life events.
- Index fund value counts toward net worth, investments and the net-worth breakdown.

Career
- Ask for a raise once every six months. The odds depend on tenure, knowledge, reputation and mood. A refusal costs some satisfaction.
- Promotions climb Senior → Lead → Principal without stacking titles.
- "Apply to top 5 matches" sends your five best applications in one day.
- Current job card with pay, tenure, raise odds and next title.

Life
- Five starting scenarios: Standard, College graduate, Street-smart hustler, Trust fund and Rough start. New-game modal with a name field.
- Year in review every January 1: net worth change, earnings, spending, savings rate, top income and spending categories, milestones and events. Past years are listed in Profile.
- Six new life events: insider tip, wedding invitation, scholarship, roommate offer, tenant damage and market panic.
- Seven new milestones (41 in total): index investor, automation, 800 credit, financial independence, young millionaire, first raise and Principal.
- Inbox categories (Career, Money, Business, Investing, Property, Milestones, Life), read filters, mark shown as read and delete read.

Interface and fixes
- Every remaining confirm() and prompt() in reachable paths is an in-page dialog, so auto-play never blocks.
- Advancing a week or a month stops early when a job offer or a life decision arrives. Before this, an offer could expire unseen inside a month jump.
- Debt-free players build credit history at half speed instead of not at all.
- Year reviews for saves from earlier versions start counting from the upgrade day and are marked as partial years.
- Payday toasts show formatted amounts. Raise results no longer show two toasts.
- Dashboard tips point to automation, the index fund and credit repair. The Debt stat shows your credit score.

## v0.14 overhaul

Play
- Auto-play with Play/Pause and 1x, 3x, 10x and 30x speeds. It pauses for job offers, life decisions, deal flow, buyout offers and businesses in distress (toggle in Help).
- Keyboard shortcuts: Space, D, W, M, [ and ], H, I, G, K and ?.
- Life events with choices, a 10-day decision window and a safe default. Results are recorded in a Life story.
- 34 milestones with progress tracking, a Milestones page and toast notifications.
- Toast notifications for paydays, offers, promotions, graduations, order fills and warnings. Click one to open the message.

Interface
- New dark and light themes, grouped navigation with icons and badges, a live market ticker, and stat cards with 30-day change.
- New dashboard: net worth hero with a 1M/3M/1Y/All chart, an action center for anything needing attention, suggested next steps, quick time actions, a situation summary, milestone progress, net worth composition and a market pulse.
- Interactive charts with hover values and dates. Net worth is tracked daily.
- Markets: top gainers and losers, a watchlist, 1-month sparklines, a richer company page with range selector, Max buy and Max sell, position and average cost.
- Portfolio: average cost, P/L in dollars and percent, today's change and weight.
- Job offers appear on the Career page. Founding a company and renaming use in-page forms instead of browser prompts. Native alerts became toasts.
- Phone layout keeps controls reachable.

Fixes
- Profile Rename called a function that did not exist.
- Finishing a lower program (for example a trade certificate after a bachelor's) downgraded education. MBA enrollment required exactly a bachelor's.
- Staff reductions were blocked when severance exceeded company cash, trapping companies in distress.
- A CEO who stepped down could never resume the role.
- Founding a company with too little cash showed the wrong reason.
- Expired job offers left their applications marked as offers after a save round-trip.
- Removed private-sale code that bypassed venture bookkeeping, and an unused capital form.
- Saves are throttled during play and flushed on page close.

## Staffing overhaul

- Employees stay on staff until the player changes the staffing plan or the company closes. Liquidity warnings still pause discretionary budgets and track missed payments.
- One staffing plan sets all three departmental targets, with upfront cost, payroll and delivery capacity previews.
- Compensation affects operations output per employee as well as payroll.

## v0.13 maintenance update

- Day, week, and month advancement use the daily safety net when essentials exceed available cash and savings. Biweekly payroll, accrued wages, and the save key are preserved. Unpaid periods now advance the pay-statement date range.
- Basic leases can bridge a temporary shortfall through payday. The dashboard shows when essential expense support is active.
- Restored the New game and Theme header controls.
- Acquisition offers from buyers that have ceased operating now close without creating proceeds.
- Added payroll and housing regressions, project documentation, and a checkpoint in backup-v0.13-original.


