import { expect, test } from 'bun:test';
import { Effect } from 'effect';
import * as Statement from 'effect/sql/Statement';
import { withSqlSpan } from '../../src/effect/shared.ts';

const name = (getQueryText: () => string) =>
	withSqlSpan([['db.namespace', 'app']], 'execute', 1, getQueryText, (span) => Effect.succeed(span.name));

test('default span names include only a safe summary or the connection target', async () => {
	for (
		const [sql, expected] of [
			[' select 1; ', 'SELECT 1'],
			['SELECT * FROM users WHERE id = $1', 'SELECT users'],
			['select "users"."id", "name" from "public"."users" where name = \'private\'', 'SELECT users'],
			['INSERT INTO pets (name) VALUES ($1)', 'INSERT pets'],
			['select 123456', 'app'],
			["select 'from secret'", 'app'],
			['select * /* from secret */ from users', 'app'],
			['select * from "private data"', 'app'],
			['select * from (select 1) as secret', 'app'],
		] as const
	) {
		expect(await Effect.runPromise(name(() => sql))).toBe(expected);
	}
});

test('an explicit generator can keep the target name without reading the query', async () => {
	const effect = name(() => {
		throw new Error('unexpected compilation');
	});
	expect(await Effect.runPromise(Effect.provideService(effect, Statement.SpanNameGenerator, Statement.spanName)))
		.toBe('app');
});
