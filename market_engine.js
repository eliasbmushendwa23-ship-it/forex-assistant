// Deterministic 4H & 15M CSV Candle Parser (MetaTrader 5 & TradingView compatible)
const MarketEngine = (() => {
  function parseCsvCandles(csvText) {
    const lines = csvText.trim().split(/\r?\n/).filter(l => l.trim().length > 0);
    if (lines.length < 2) return [];

    // Detect delimiter (tab from MT5 export or comma from TradingView)
    const delim = lines[0].includes('\t') ? '\t' : ',';
    const headers = lines[0].split(delim).map(h => h.replace(/[<>"']/g, '').trim().toLowerCase());

    const idx = {
      date: headers.findIndex(h => h.includes('date') || h.includes('time')),
      time: headers.findIndex(h => h === 'time'),
      open: headers.findIndex(h => h === 'open'),
      high: headers.findIndex(h => h === 'high'),
      low: headers.findIndex(h => h === 'low'),
      close: headers.findIndex(h => h === 'close')
    };

    const startRow = (idx.open !== -1 && idx.close !== -1) ? 1 : 0;
    const candles = [];

    for (let i = startRow; i < lines.length; i++) {
      const cols = lines[i].split(delim).map(c => c.replace(/["']/g, '').trim());
      if (cols.length < 5) continue;

      let timestamp = cols[0];
      let o, h, l, c;

      if (idx.open !== -1) {
        timestamp = (idx.date !== -1 && idx.time !== -1 && idx.date !== idx.time)
          ? `${cols[idx.date]} ${cols[idx.time]}`
          : (cols[idx.date !== -1 ? idx.date : 0]);
        o = parseFloat(cols[idx.open]);
        h = parseFloat(cols[idx.high]);
        l = parseFloat(cols[idx.low]);
        c = parseFloat(cols[idx.close]);
      } else {
        // Fallback standard format: Date/Time, Open, High, Low, Close
        o = parseFloat(cols[1]);
        h = parseFloat(cols[2]);
        l = parseFloat(cols[3]);
        c = parseFloat(cols[4]);
      }

      if (![o, h, l, c].some(Number.isNaN)) {
        candles.push({ time: timestamp, open: o, high: h, low: l, close: c });
      }
    }
    return candles;
  }

  // Rule: 4H candle whose high (low) is above (below) 2 candles on each side.
  function detectSwings(closedCandles) {
    const swingHighs = [];
    const swingLows = [];

    for (let i = 2; i <= closedCandles.length - 3; i++) {
      const cur = closedCandles[i];
      const isHigh =
        cur.high > closedCandles[i - 1].high &&
        cur.high > closedCandles[i - 2].high &&
        cur.high > closedCandles[i + 1].high &&
        cur.high > closedCandles[i + 2].high;

      const isLow =
        cur.low < closedCandles[i - 1].low &&
        cur.low < closedCandles[i - 2].low &&
        cur.low < closedCandles[i + 1].low &&
        cur.low < closedCandles[i + 2].low;

      if (isHigh) swingHighs.push({ index: i, price: cur.high, time: cur.time });
      if (isLow) swingLows.push({ index: i, price: cur.low, time: cur.time });
    }

    return { swingHighs, swingLows };
  }

  // Rule: Last two swing highs and lows both rising = RISING; both falling = FALLING; else MIXED
  function detectBias(swingHighs, swingLows) {
    if (swingHighs.length < 2 || swingLows.length < 2) return 'MIXED';
    const h1 = swingHighs[swingHighs.length - 2].price;
    const h2 = swingHighs[swingHighs.length - 1].price;
    const l1 = swingLows[swingLows.length - 2].price;
    const l2 = swingLows[swingLows.length - 1].price;

    if (h2 > h1 && l2 > l1) return 'RISING';
    if (h2 < h1 && l2 < l1) return 'FALLING';
    return 'MIXED';
  }

  // Rule: At least 2 swing points within zoneSpread pips, each followed by moveAway pips
  function findBestZone(closedCandles, swings, direction, settings) {
    const isBuy = direction === 'BUY';
    const points = isBuy ? swings.swingLows : swings.swingHighs;
    const maxSpread = settings.zoneSpread * 0.0001;
    const minMove = settings.zoneMove * 0.0001;

    const qualified = points.filter(pt => {
      let maxMove = 0;
      for (let j = pt.index + 1; j < closedCandles.length; j++) {
        const move = isBuy
          ? closedCandles[j].high - pt.price
          : pt.price - closedCandles[j].low;
        if (move > maxMove) maxMove = move;
      }
      pt.moveAwayPips = Math.round(maxMove * 10000 * 10) / 10;
      return maxMove >= minMove;
    });

    if (qualified.length < 2) return null;

    for (let i = qualified.length - 1; i >= 1; i--) {
      const anchor = qualified[i];
      const cluster = qualified.filter(p => Math.abs(p.price - anchor.price) <= maxSpread);
      if (cluster.length >= 2) {
        const prices = cluster.map(c => c.price);
        const low = Math.min(...prices);
        const high = Math.max(...prices);
        const spreadPips = Math.round((high - low) * 10000 * 10) / 10;
        const bestMove = Math.max(...cluster.map(c => c.moveAwayPips));

        const oppSwings = isBuy ? swings.swingHighs : swings.swingLows;
        const validOpp = oppSwings
          .map(s => s.price)
          .filter(p => (isBuy ? p > high : p < low));
        const oppPrice = validOpp.length > 0
          ? (isBuy ? Math.min(...validOpp) : Math.max(...validOpp))
          : null;

        return {
          touches: cluster.length,
          spreadPips,
          moveAwayPips: bestMove,
          zoneLow: low,
          zoneHigh: high,
          oppZonePrice: oppPrice
        };
      }
    }
    return null;
  }

  return { parseCsvCandles, detectSwings, detectBias, findBestZone };
})();
