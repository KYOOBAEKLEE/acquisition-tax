// 부동산 취득세 계산(지방교육세·농어촌특별세 포함) — 기준 확인일 2026-12-07 (국가법령정보센터 원문)
// 주택 유상취득 1~3%: 지방세법 제11조①8호 (6억 초과 9억 이하 = (가액×2/3억 − 3)/100, 소수점 넷째자리까지 반올림)
// 다주택·법인 중과 8%·12%: 제13조의2① (표준 4% + 중과기준세율 2%×2배 또는 ×4배)
// 지방교육세: 제151조①1호 (주택 1~3%는 세율×50%×20% = 세율×10%, 중과는 (4%−2%)×20% = 0.4%)
// 농어촌특별세: 표준세율 2%로 산출한 세액×10% = 0.2%, 중과는 (중과세율−2%)×10%, 전용 85㎡ 이하 주택 비과세
// 생애최초 감면: 지방세특례제한법 제36조의3 (12억 이하, 산출세액에서 200만원·소형/인구감소지역 300만원 공제, 2028-12-31까지, 중과 미적용)
var EOK = 100000000, MAN = 10000;
var fl10 = function (x) { return Math.floor((x + 1e-6) / 10) * 10; };  // 지방세 10원 미만 버림
function houseRate(p) {
  if (p <= 6 * EOK) return 0.01;
  if (p <= 9 * EOK) return Math.round((p * 2 / (3 * EOK) - 3) * 100) / 10000;  // 송파구청 계산기와 같은 방식(1.6667% → 1.67%)
  return 0.03;
}
// n = 이번 집을 포함한 세대 주택 수, adj = 조정대상지역, temp = 일시적 2주택
function heavyRate(n, adj, temp, corp) {
  if (corp || n >= 4 || (n >= 3 && adj)) return 0.12;
  if (n === 3 || (n === 2 && adj && !temp)) return 0.08;
  return 0;
}
// o: {kind:'house'|'other', price, n, adj, temp, corp, big(전용 85㎡ 초과), first(생애최초 공제 한도 원, 0이면 미적용)}
function acqTax(o) {
  var p = o.price, r = { heavy: 0, relief: 0 };
  if (o.kind === 'other') {  // 토지·상가·오피스텔 등 주택 외 유상취득(제11조①7호나목)
    r.rate = 0.04; r.acq = fl10(p * 0.04); r.edu = fl10(p * 0.004); r.rural = fl10(p * 0.002);
  } else {
    var first = o.first && !o.corp && p <= 12 * EOK ? o.first : 0;
    r.heavy = first ? 0 : heavyRate(o.n, o.adj, o.temp, o.corp);
    r.rate = r.heavy || houseRate(p);
    r.acq = fl10(p * r.rate);
    r.edu = r.heavy ? fl10(p * 0.004) : fl10(p * r.rate * 0.1);
    r.rural = o.big ? fl10(p * (r.heavy ? (r.heavy - 0.02) * 0.1 : 0.002)) : 0;
    if (first) {
      r.relief = Math.min(r.acq, first); r.acq -= r.relief;
      if (o.big) r.rural += fl10(r.relief * 0.2);  // (가정) 감면세액의 20% 농특세(농특세법 제5조①1호), 85㎡ 이하는 비과세
    }
  }
  r.total = r.acq + r.edu + r.rural;
  return r;
}

if (typeof module !== 'undefined') module.exports = { acqTax: acqTax, houseRate: houseRate, heavyRate: heavyRate };

// 검증: node acq.js (예시는 output/research/2026-12-07-취득세계산기.md 표와 같다)
if (typeof require !== 'undefined' && require.main === module) {
  var a = require('assert'), H = function (x) { x.kind = 'house'; x.n = x.n || 1; return acqTax(x); };
  var t = H({ price: 5 * EOK });                                     // 당근부동산 예시: 500만·50만·0 = 550만
  a.deepStrictEqual([t.acq, t.edu, t.rural, t.total], [5000000, 500000, 0, 5500000]);
  t = H({ price: 7 * EOK, big: true });                              // 송파구청 계산식: 1.67%
  a.strictEqual(t.rate, 0.0167); a.deepStrictEqual([t.acq, t.edu, t.rural], [11690000, 1169000, 1400000]);
  a.strictEqual(houseRate(7.5 * EOK), 0.02); a.strictEqual(houseRate(8 * EOK), 0.0233);
  a.strictEqual(houseRate(6 * EOK), 0.01); a.strictEqual(houseRate(9 * EOK), 0.03); a.strictEqual(houseRate(6.3 * EOK), 0.012);
  a.strictEqual(H({ price: 9.1 * EOK }).acq, 27300000);
  t = H({ price: 10 * EOK, n: 3, adj: true, big: true });            // 조정 3주택 12% + 0.4% + 1.0% = 13.4%
  a.deepStrictEqual([t.acq, t.edu, t.rural, t.total], [120000000, 4000000, 10000000, 134000000]);
  t = H({ price: 10 * EOK, n: 2, adj: true });                       // 조정 2주택 85㎡ 이하 8.4%
  a.deepStrictEqual([t.heavy, t.total], [0.08, 84000000]);
  a.strictEqual(H({ price: 10 * EOK, n: 2, adj: true, big: true }).total, 90000000);  // 9.0%
  a.strictEqual(H({ price: 10 * EOK, n: 2, adj: true, temp: true }).heavy, 0);       // 일시적 2주택은 일반세율
  a.strictEqual(H({ price: 10 * EOK, n: 2 }).heavy, 0);                               // 비조정 2주택 일반
  a.strictEqual(H({ price: 10 * EOK, n: 3 }).heavy, 0.08);                            // 비조정 3주택 8%
  a.strictEqual(H({ price: 10 * EOK, n: 4 }).heavy, 0.12);                            // 비조정 4주택 12%
  a.strictEqual(H({ price: 3 * EOK, corp: true }).heavy, 0.12);                       // 법인 12%
  t = H({ price: 3 * EOK, first: 200 * MAN });                       // 생애최초: 300만 − 200만
  a.deepStrictEqual([t.relief, t.acq, t.edu, t.total], [2000000, 1000000, 300000, 1300000]);
  a.strictEqual(H({ price: 1.5 * EOK, first: 200 * MAN }).acq, 0);    // 150만 전액 면제
  a.strictEqual(H({ price: 13 * EOK, first: 200 * MAN }).relief, 0);  // 12억 초과는 감면 없음
  t = H({ price: 8 * EOK, big: true, first: 200 * MAN });            // 1,864만 − 200만, 농특 160만 + 감면분 20% 40만
  a.deepStrictEqual([t.acq, t.rural], [16640000, 2000000]);
  t = acqTax({ kind: 'other', price: 5 * EOK });                      // 상가·토지 4.6%
  a.deepStrictEqual([t.acq, t.edu, t.rural, t.total], [20000000, 2000000, 1000000, 23000000]);
  console.log('ok 취득세 검증 통과');
}
