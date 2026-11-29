import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

test('sleep sources, stage totals and calendar boundaries', async () => {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  });
  try {
    const { selectSleeps } = await server.ssrLoadModule(
      '/src/core/hooks/useSleeps.ts'
    );
    const { periods, windowStats } =
      await server.ssrLoadModule('/src/core/sleep.ts');
    const { records, isDemoData } = selectSleeps([], true);
    assert.equal(isDemoData, true);
    assert.equal(new Set(records.map((n) => n.date)).size, 150);
    assert.deepEqual(selectSleeps([], false), {
      records: [],
      isDemoData: false,
    });
    assert.deepEqual(selectSleeps([records[0]], true), {
      records: [records[0]],
      isDemoData: false,
    });
    for (const night of records) {
      const totals = [0, 0, 0, 0];
      let offset = 0;
      for (const [start, minutes, code] of night.stages) {
        assert.equal(start, offset);
        totals[code] += minutes * 60;
        offset += minutes;
      }
      assert.deepEqual(totals, [
        night.deep_seconds,
        night.light_seconds,
        night.rem_seconds,
        night.awake_seconds,
      ]);
      assert.equal(
        totals[0] + totals[1] + totals[2],
        night.total_sleep_seconds
      );
      assert.equal(
        (night.bedtime_minutes + offset) % 1440,
        night.waketime_minutes
      );
    }
    assert.deepEqual(periods('2024-03-31', 'month'), [
      '2024-03-01',
      '2024-02-01',
      '2024-02-29',
    ]);
    assert.deepEqual(periods('2026-01-01', 'week'), [
      '2025-12-29',
      '2025-12-22',
      '2025-12-25',
    ]);
    assert.equal(
      windowStats([
        { bedtime_minutes: 1430, waketime_minutes: 480 },
        { bedtime_minutes: 10, waketime_minutes: 480 },
      ]).bed,
      0
    );
  } finally {
    await server.close();
  }
});
