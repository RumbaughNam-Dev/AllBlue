const test = require('node:test');
const assert = require('node:assert/strict');
const { loadModule } = require('./helpers.cjs');

const essay = loadModule('features/community/essay.ts', {});
const notices = loadModule('features/community/notices.ts', {});
const greetings = loadModule('features/community/greetingDates.ts', {});
const { applyStyle, allHave, essayHasContent, fromBody, insertImage, insertMedia, removeImage, spansText, spliceSpans, styleAt, textChange, toBody, youtubeId } = essay;
const plain = value => JSON.parse(JSON.stringify(value));

test('typing keeps the style at the caret and merges equal runs', () => {
  const spans = [{ t: '바다', b: true }, { t: '가 좋아' }];
  const change = textChange(spansText(spans), '바다아가 좋아');
  assert.deepEqual(plain(change), { start: 2, end: 2, inserted: '아' });
  assert.deepEqual(plain(spliceSpans(spans, change.start, change.end, change.inserted, styleAt(spans, change.start))),
    [{ t: '바다아', b: true }, { t: '가 좋아' }]);
  // deleting across both runs
  const removed = textChange('바다가 좋아', '바 좋아');
  assert.deepEqual(plain(spliceSpans(spans, removed.start, removed.end, removed.inserted, {})), [{ t: '바', b: true }, { t: ' 좋아' }]);
});

test('youtube links: watch, youtu.be, shorts and m. links give the video id; other text does not', () => {
  assert.equal(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s'), 'dQw4w9WgXcQ');
  assert.equal(youtubeId(' https://youtu.be/dQw4w9WgXcQ?si=x '), 'dQw4w9WgXcQ');
  assert.equal(youtubeId('https://youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(youtubeId('https://m.youtube.com/watch?feature=share&v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(youtubeId('보세요 https://youtu.be/dQw4w9WgXcQ'), null);
  assert.equal(youtubeId('https://vimeo.com/1'), null);
});

test('a pasted video splits the paragraph at the caret, round-trips through the body, and removing it joins the text', () => {
  const blocks = fromBody([{ type: 'p', spans: [{ t: '앞 글뒤 글' }] }]);
  const { blocks: withVideo, focusKey } = insertMedia(blocks, blocks[0].key, 3, { type: 'yt', id: 'dQw4w9WgXcQ' });
  assert.deepEqual(plain(toBody(withVideo)), [
    { type: 'p', spans: [{ t: '앞 글' }] }, { type: 'yt', id: 'dQw4w9WgXcQ' }, { type: 'p', spans: [{ t: '뒤 글' }] },
  ]);
  assert.equal(focusKey, withVideo[2].key);
  // 서버가 옛 앱용으로 붙인 링크 글자는 버림
  const loaded = fromBody([{ type: 'yt', id: 'dQw4w9WgXcQ', spans: [{ t: 'https://youtu.be/dQw4w9WgXcQ' }] }]);
  assert.deepEqual(plain(toBody(loaded)), [{ type: 'yt', id: 'dQw4w9WgXcQ' }]);
  assert.equal(essayHasContent(loaded), true);
  const joined = removeImage(withVideo, withVideo[1].key);
  assert.deepEqual(plain(toBody(joined.blocks)), [{ type: 'p', spans: [{ t: '앞 글\n뒤 글' }] }]);
});

test('toolbar styles a selection: toggles flags, replaces size and color, drops defaults', () => {
  let spans = [{ t: '오늘 바다' }];
  spans = applyStyle(spans, 3, 5, { b: true, c: '#00b4d8' });
  assert.deepEqual(plain(spans), [{ t: '오늘 ' }, { t: '바다', b: true, c: '#00B4D8' }]);
  assert.equal(allHave(spans, 3, 5, 'b'), true);
  assert.equal(allHave(spans, 0, 5, 'b'), false);
  spans = applyStyle(spans, 0, 5, { b: false, c: '#FFFFFF', s: 'M' });
  assert.deepEqual(plain(spans), [{ t: '오늘 바다' }]);
});

test('a photo splits the paragraph at the caret and removing it joins them again', () => {
  const blocks = fromBody([{ type: 'p', spans: [{ t: '첫 줄\n둘째 줄' }] }]);
  const { blocks: withImage, focusKey } = insertImage(blocks, blocks[0].key, 4, { url: 'u', w: 4, h: 3 });
  assert.deepEqual(plain(toBody(withImage)), [
    { type: 'p', spans: [{ t: '첫 줄' }] }, { type: 'img', url: 'u', w: 4, h: 3 }, { type: 'p', spans: [{ t: '둘째 줄' }] },
  ]);
  assert.equal(focusKey, withImage[2].key);
  const image = withImage.find(b => b.type === 'img');
  const joined = removeImage(withImage, image.key);
  assert.deepEqual(plain(toBody(joined.blocks)), [{ type: 'p', spans: [{ t: '첫 줄\n둘째 줄' }] }]);
  // 기본은 앞 문단의 입력칸이 남고 그 글자 위치는 그대로
  assert.deepEqual([joined.key, joined.shift], [withImage[0].key, 0]);
});

test('removing a photo while writing below it keeps that text box, and its caret moves past the text joined in front', () => {
  const blocks = fromBody([{ type: 'p', spans: [{ t: '위 글' }] }, { type: 'img', url: 'u' }, { type: 'p', spans: [{ t: '아래 글', b: true }] }]);
  const below = blocks[2].key;
  const joined = removeImage(blocks, blocks[1].key, below);
  assert.deepEqual(plain(joined.blocks), [{ key: below, type: 'p', spans: [{ t: '위 글\n' }, { t: '아래 글', b: true }] }]);
  // '위 글' 3자 + 줄바꿈 1자만큼 밀림
  assert.deepEqual([joined.key, joined.shift], [below, 4]);
  // 빈 문단과 붙이면 줄바꿈 없이 붙음
  const empty = fromBody([{ type: 'img', url: 'u' }, { type: 'p', spans: [{ t: '글' }] }]);
  const merged = removeImage(empty, empty[1].key, empty[2].key);
  assert.deepEqual([spansText(merged.blocks[0].spans), merged.shift], ['글', 0]);
  // 문단 사이가 아닌 사진은 그냥 빠짐
  assert.deepEqual(plain(removeImage([blocks[0], blocks[1]], blocks[1].key)), { blocks: plain([blocks[0]]), key: null, shift: 0 });
});

test('loading a saved essay puts a text box around every photo', () => {
  const blocks = fromBody([{ type: 'img', url: 'a' }, { type: 'img', url: 'b' }]);
  assert.deepEqual(plain(blocks.map(b => b.type)), ['p', 'img', 'p', 'img', 'p']);
  assert.deepEqual(plain(toBody(blocks)), [{ type: 'img', url: 'a' }, { type: 'img', url: 'b' }]);
});

test('community notices open the post, removals open nothing, reports open the admin list', () => {
  assert.deepEqual(plain(notices.communityNoticeDestination('COMMUNITY_REPLY', 7)), { pathname: '/community-post', params: { id: '7' } });
  assert.equal(notices.communityNoticeDestination('COMMUNITY_REMOVED', 7), null);
  assert.deepEqual(plain(notices.communityNoticeDestination('COMMUNITY_REPORT', null)), { pathname: '/community-reports', params: {} });
  assert.equal(notices.communityNoticeDestination('CREATE_APPROVED', 7), null);
});

test('greeting dates move by day and month and the calendar starts on the right weekday', () => {
  assert.equal(greetings.shiftDay('2026-11-01', -1), '2026-10-31');
  assert.equal(greetings.shiftMonth('2026-01', -1), '2025-12');
  assert.equal(greetings.dayLabel('2026-11-02'), '11월 2일 (월)');
  const cells = greetings.monthCells('2026-11');
  assert.equal(cells[0], '2026-11-01'); // 2026-11-01 is a Sunday
  assert.equal(cells.length, 30);
});

test('a greeting tag notice opens that day\'s greetings (push brings the day, the bell uses the Korean date of the notice)', () => {
  assert.deepEqual(plain(notices.communityNoticeDestination('COMMUNITY_GREETING_MENTION', null, '2026-11-06')), { pathname: '/community-greetings', params: { date: '2026-11-06' } });
  assert.deepEqual(plain(notices.communityNoticeDestination('COMMUNITY_GREETING_MENTION', null, 'nope')), { pathname: '/community-greetings', params: {} });
  assert.equal(notices.koreaDay('2026-11-05T16:30:00.000Z'), '2026-11-06'); // 11-06 01:30 한국
  assert.equal(notices.koreaDay('2026-11-06T03:00:00.000Z'), '2026-11-06');
  assert.equal(notices.koreaDay(undefined), undefined);
  // 글 태그는 그대로 글로
  assert.deepEqual(plain(notices.communityNoticeDestination('COMMUNITY_MENTION', 7, '2026-11-06')), { pathname: '/community-post', params: { id: '7' } });
});
