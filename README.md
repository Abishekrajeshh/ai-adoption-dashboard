# AI Adoption Dashboard

Who uses AI at work, how much, and what it costs. An interactive dashboard with four pages, plus a Tableau version.

![Screenshot of the dashboard](docs/screenshot.png)

**All the data is made up.** It covers 660 fictional employees over 36 months. The AI platform names are real, but their figures are not.

## Problem

A company can say "93% of our people used AI this year" and still not know who relies on it, what each prompt costs, or whether the budget will hold.

## Live demo

[Open the dashboard](https://enterprise-ai-adoption-dashboard.netlify.app/)

The story behind it, on Medium: [The AI Budget Finished 7% Under. So Why Was November on Fire?](https://abishekrajeshh.medium.com/the-ai-budget-finished-7-under-so-why-was-november-on-fire-21556101003f)

## What it does

- Filters every page by period, department, region, country, platform and job level.
- **Overview:** active users, adoption rate, prompts and spend, with a trend, a platform radar, department bars and a globe you can turn.
- **Usage and cost:** monthly spend against budget, spend by platform, and prompts per active user by department and month.
- **Satisfaction:** ratings over time, and by department and job level.
- **Employees:** power, regular, light and inactive users, with a table you can search and sort.
- Loads your own CSV. The file stays in the browser tab and is not uploaded or saved.

## What the sample shows

- Spend finished 2026 at 7% under budget, but September, October and November were each over it.
- Each prompt got 7% cheaper, while each active user got 10% more expensive, because people used it more.
- The busiest 62 of 617 active users sent 36% of all prompts.

## How to run

Download the folder and open `index.html` in a browser. There is nothing to install. The page loads its font from Google Fonts.

## Tableau version

`tableau/AI_Adoption.twbx` has two dashboards built on the same data, Executive overview and Usage and cost. It needs Tableau 2026.1 or later; Tableau Public is free.

## Data

`data/ai_adoption_sample.csv` has one row per employee per month. People who used nothing that month have 0 prompts, so they count in the adoption rate.

- **Active user** = an employee with at least one prompt in the period
- **Adoption rate** = active users ÷ all employees in the filter
- **Budget** = $27 per employee per month

## Files

| File | What it holds |
|---|---|
| `index.html`, `style.css` | The page and its look |
| `app.js` | Filters, calculations and charts |
| `data.js` | The sample data generator and the CSV reader |
| `land.js` | Country outlines, from Natural Earth |
| `vendor/` | d3-geo and d3-array, which draw the globe |

## Credit

Inspired by [Enterprise AI Adoption and Spend](https://public.tableau.com/app/profile/pradeepkumar.g/viz/EnterpriseAIAdoptionandSpendDataApps/data_apps) by Pradeep Kumar G on Tableau Public. The code, data and calculations here are separate.
