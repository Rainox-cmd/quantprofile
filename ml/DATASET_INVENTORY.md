# Quantfolio ML Dataset Inventory Report

**Source Archive:** `archive.zip` (491.7 MB, Stooq-derived Kaggle *Huge Stock Market Dataset*, preserved intact)  
**Inspection Method:** Streamed directly from `archive.zip` (`Data/Stocks/*.us.txt` and `Data/ETFs/*.us.txt`)  
**Source Schema:** `Date,Open,High,Low,Close,Volume,OpenInt`  
**Price Type Note:** `Close` reflects split/dividend-adjusted historical closing prices from the source dataset (e.g., `AAPL` 1984-09-07 at `0.42388`). `OpenInt` is always `0` and is dropped during cleaning.

---

## Selected 23-Asset Balanced Universe

All 23 selected assets have **0 invalid rows**, **0 duplicate dates**, and full overlapping coverage from **`2005-02-25` to `2017-11-10`** (`3,201` aligned trading days = ~12.7 years).

| Symbol | Category | Source Entry | First Available Date | Last Available Date | Total Rows | Invalid | Dupes | Quality Status |
|---|---|---|---|---|---|---|---|---|
| `AAPL` | Technology | `Data/Stocks/aapl.us.txt` | `1984-09-07` | `2017-11-10` | 8,364 | 0 | 0 | Valid |
| `MSFT` | Technology | `Data/Stocks/msft.us.txt` | `1986-03-13` | `2017-11-10` | 7,983 | 0 | 0 | Valid |
| `GOOGL` | Technology | `Data/Stocks/googl.us.txt` | `2004-08-19` | `2017-11-10` | 3,333 | 0 | 0 | Valid |
| `NVDA` | Technology | `Data/Stocks/nvda.us.txt` | `1999-01-22` | `2017-11-10` | 4,733 | 0 | 0 | Valid |
| `INTC` | Technology | `Data/Stocks/intc.us.txt` | `1972-01-07` | `2017-11-10` | 11,556 | 0 | 0 | Valid |
| `AMZN` | Consumer | `Data/Stocks/amzn.us.txt` | `1997-05-16` | `2017-11-10` | 5,153 | 0 | 0 | Valid |
| `WMT` | Consumer | `Data/Stocks/wmt.us.txt` | `1972-03-20` | `2017-11-10` | 11,443 | 0 | 0 | Valid |
| `PG` | Consumer | `Data/Stocks/pg.us.txt` | `1970-01-02` | `2017-11-10` | 12,075 | 0 | 0 | Valid |
| `KO` | Consumer | `Data/Stocks/ko.us.txt` | `1970-01-02` | `2017-11-10` | 12,075 | 0 | 0 | Valid |
| `JPM` | Finance | `Data/Stocks/jpm.us.txt` | `1970-01-02` | `2017-11-10` | 12,074 | 0 | 0 | Valid |
| `BAC` | Finance | `Data/Stocks/bac.us.txt` | `1986-05-29` | `2017-11-10` | 7,929 | 0 | 0 | Valid |
| `GS` | Finance | `Data/Stocks/gs.us.txt` | `1999-05-04` | `2017-11-10` | 4,661 | 0 | 0 | Valid |
| `JNJ` | Healthcare | `Data/Stocks/jnj.us.txt` | `1970-01-02` | `2017-11-10` | 12,074 | 0 | 0 | Valid |
| `PFE` | Healthcare | `Data/Stocks/pfe.us.txt` | `1982-01-04` | `2017-11-10` | 9,042 | 0 | 0 | Valid |
| `UNH` | Healthcare | `Data/Stocks/unh.us.txt` | `1990-03-26` | `2017-11-10` | 6,964 | 0 | 0 | Valid |
| `CAT` | Industrial | `Data/Stocks/cat.us.txt` | `1970-01-02` | `2017-11-10` | 12,075 | 0 | 0 | Valid |
| `BA` | Industrial | `Data/Stocks/ba.us.txt` | `1970-01-02` | `2017-11-10` | 12,074 | 0 | 0 | Valid |
| `XOM` | Energy | `Data/Stocks/xom.us.txt` | `1970-01-02` | `2017-11-10` | 12,074 | 0 | 0 | Valid |
| `CVX` | Energy | `Data/Stocks/cvx.us.txt` | `1970-01-02` | `2017-11-10` | 12,073 | 0 | 0 | Valid |
| `SPY` | Broad-Market ETF | `Data/ETFs/spy.us.txt` | `2005-02-25` | `2017-11-10` | 3,201 | 0 | 0 | Valid (Benchmark) |
| `QQQ` | Technology ETF | `Data/ETFs/qqq.us.txt` | `1999-03-10` | `2017-11-10` | 4,701 | 0 | 0 | Valid |
| `IWM` | Broad-Market ETF | `Data/ETFs/iwm.us.txt` | `2005-02-25` | `2017-11-10` | 3,201 | 0 | 0 | Valid |
| `XLK` | Technology ETF | `Data/ETFs/xlk.us.txt` | `2005-02-25` | `2017-11-10` | 3,201 | 0 | 0 | Valid |

### Notes on Duplicated Folders in `archive.zip`
`archive.zip` contains mirrored root folders (`Data/Stocks` + `Stocks` and `Data/ETFs` + `ETFs`). The Colab pipeline reads exclusively from `Data/Stocks/` and `Data/ETFs/` (or direct uploaded files) to avoid duplicate ingestion.
