/**
 * _ReplyText: what a parser makes of a reply. The elements are plain HTML, apart from the three parts that
 * go into the parser: the link, the code and the table.
 */
import { NockerlCodeBlock, NockerlLink, NockerlProseTable, type ComposeContract } from '@dizyx/nockerl-react';
import { colored } from './_colored';

const CODE = colored(`k|fun| f|nextDelay|(attempt: t|Int|): t|Long| =
  minOf(n|30_000|, n|1_000| shl attempt) + Random.nextLong(n|250|)`);

const PICTURE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 140"><rect width="640" height="140" fill="teal"/><path d="M40 110 160 60 280 85 400 40 520 70 600 30" fill="none" stroke="white" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
)}`;

const ReplyText = () => (
  <>
    <h1>Why the client hammered the gateway</h1>
    <p>
      The reconnect loop had <strong>no limit</strong>, so it tried again and again while the network was down. The wait is in{' '}
      <code>src/net/backoff.ts</code>, and <em>every</em> client came back at the same moment. <NockerlLink href="#parameters">The guide</NockerlLink> has
      more about it.
    </p>
    <h2>What I changed</h2>
    <ol>
      <li>The wait is capped at 30 seconds</li>
      <li>
        A little randomness for each client
        <ul>
          <li>
            between 0 and <code>250</code> ms
          </li>
          <li>not for the first try, so that a short break stays short</li>
        </ul>
      </li>
      <li>
        <del>The second loop</del> is gone
      </li>
    </ol>
    <NockerlCodeBlock filename="Backoff.kt" language="Kotlin" code={CODE} />
    <h3>Still to do</h3>
    <ul>
      <li>
        <input type="checkbox" checked disabled readOnly /> Tests for the cap
      </li>
      <li>
        <input type="checkbox" disabled readOnly /> Tests for the randomness
      </li>
    </ul>
    <blockquote>
      <p>If every client waits for exactly one second, they all come back at once. A little randomness is enough.</p>
    </blockquote>
    <h4>How long a client waits</h4>
    <NockerlProseTable>
      <thead>
        <tr>
          <th>Try</th>
          <th>Before</th>
          <th>Now</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>1</td>
          <td>1 second</td>
          <td>1 second</td>
        </tr>
        <tr>
          <td>6</td>
          <td>64 seconds</td>
          <td>30 seconds, and up to 250 ms more</td>
        </tr>
      </tbody>
    </NockerlProseTable>
    <hr />
    <p>
      <img src={PICTURE} alt="Tries for each minute, before and after" />
    </p>
  </>
);

// The plain elements are what this is about: NockerlProse gives them their look.
export const compose = { tier: 'leaf', owns: ['input', 'hr'] } satisfies ComposeContract;

export default ReplyText;
