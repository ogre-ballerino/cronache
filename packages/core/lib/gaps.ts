type Numbered = { data: { numero: number } };

// Sessions newest first, with a row for each run of numbers skipped between two of them: evenings played but not written yet.
export function withGaps<S extends Numbered>(sessions: S[]): ({ session: S } | { gap: [from: number, to: number] })[] {
  return sessions.flatMap((session, i) => {
    const newer = sessions[i - 1]?.data.numero ?? session.data.numero + 1;
    const from = session.data.numero + 1;
    const to = newer - 1;
    return from > to ? [{ session }] : [{ gap: [from, to] as [number, number] }, { session }];
  });
}
