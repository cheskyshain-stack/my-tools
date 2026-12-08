"""Fetch completed month-end, dividend/split-adjusted ETF closes for Market Edge Lab."""
from pathlib import Path
import datetime as dt
import pandas as pd
import yfinance as yf
TICKERS = ['SPY','XLB','XLE','XLF','XLI','XLK','XLP','XLU','XLV','XLY']
raw = yf.download(TICKERS, start='1998-12-01', auto_adjust=True, progress=False)
if raw.empty:
    raise RuntimeError('No market data returned; check internet access and try again.')
close = raw['Close'].reindex(columns=TICKERS)
month = close.groupby(close.index.to_period('M')).last()
month = month.loc[month.index < pd.Period(dt.date.today(), freq='M')]
month = month.dropna()
if len(month) < 61 or not month.index.equals(pd.period_range(month.index[0],month.index[-1],freq='M')):
    raise RuntimeError('Missing or insufficient monthly data; no file produced.')
month.index.name = 'Date'
output = Path(__file__).with_name('market_data.csv')
month.to_csv(output)
print(f'Saved {len(month)} months ({month.index[0]} through {month.index[-1]}) to {output}')
