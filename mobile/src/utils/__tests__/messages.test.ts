import {
  displayName,
  extractOtp,
  groupThreads,
  isPhoneNumber,
  mergeMessages,
  parsePayload,
  threadKey,
  type SmsMessage,
} from '../messages';

const msg = (id: string, from: string, ts: number, body = 'merhaba'): SmsMessage => ({
  id,
  from,
  body,
  ts,
});

describe('parsePayload', () => {
  const fallback = { id: 'fallback-id', ts: 1000 };

  it('v2 JSON payload’ını ayrıştırır', () => {
    const payload = JSON.stringify({ v: 2, id: 'a1', from: 'AKBANK', body: 'Kod: 1234', ts: 5 });
    expect(parsePayload(payload, fallback)).toEqual({
      id: 'a1',
      from: 'AKBANK',
      body: 'Kod: 1234',
      ts: 5,
    });
  });

  it('rehberdeki kişi adını numarayla birlikte alır', () => {
    const payload = JSON.stringify({
      v: 2,
      id: 'a2',
      from: '+905551112233',
      name: ' Ahmet Yılmaz ',
      body: 'Selam',
      ts: 6,
    });
    expect(parsePayload(payload, fallback)).toEqual({
      id: 'a2',
      from: '+905551112233',
      name: 'Ahmet Yılmaz',
      body: 'Selam',
      ts: 6,
    });
  });

  it('boş ya da metin olmayan adı yok sayar', () => {
    for (const name of ['', '   ', 42, null]) {
      const payload = JSON.stringify({ v: 2, id: 'a3', from: '5551112233', name, body: 'x', ts: 7 });
      expect(parsePayload(payload, fallback)).not.toHaveProperty('name');
    }
  });

  it('v1 düz metni "Test" göndericili mesaja çevirir', () => {
    expect(parsePayload('123456', fallback)).toEqual({
      id: 'fallback-id',
      from: 'Test',
      body: '123456',
      ts: 1000,
    });
  });

  it('eksik alanlı JSON’u düz metin kabul eder', () => {
    const payload = JSON.stringify({ v: 2, from: 'X' });
    expect(parsePayload(payload, fallback).body).toBe(payload);
  });
});

describe('threadKey', () => {
  it('aynı numaranın farklı yazımlarını eşler', () => {
    const key = threadKey('+90 555 111 22 33');
    expect(threadKey('05551112233')).toBe(key);
    expect(threadKey('5551112233')).toBe(key);
    expect(threadKey('+905551112233')).toBe(key);
  });

  it('alfanümerik başlıkları büyük/küçük harf duyarsız eşler', () => {
    expect(threadKey('Akbank')).toBe(threadKey('AKBANK'));
    expect(threadKey('TURKCELL')).not.toBe(threadKey('AKBANK'));
  });

  it('kısa servis numaralarını korur', () => {
    expect(threadKey('3333')).toBe('3333');
  });
});

describe('isPhoneNumber', () => {
  it('numaraları alfanümerik başlıklardan ayırır', () => {
    expect(isPhoneNumber('+90 (555) 111-22-33')).toBe(true);
    expect(isPhoneNumber('3333')).toBe(true);
    expect(isPhoneNumber('AKBANK')).toBe(false);
    expect(isPhoneNumber('SMS Drop Test')).toBe(false);
  });
});

describe('extractOtp', () => {
  it('doğrulama kodunu bulur', () => {
    expect(extractOtp('Doğrulama kodunuz: 482913. Kimseyle paylaşmayın.')).toBe('482913');
    expect(extractOtp('Your verification code is 7731')).toBe('7731');
    expect(extractOtp('AKBANK şifreniz 55210934 ile giriş yapın')).toBe('55210934');
  });

  it('anahtar kelime yoksa kod döndürmez', () => {
    expect(extractOtp('Hesabınıza 1500 TL yatırıldı')).toBeNull();
    expect(extractOtp('Akşam 1930 gibi buluşalım')).toBeNull();
  });

  it('9+ haneli sayıları kod saymaz', () => {
    expect(extractOtp('Kod için 05551112233 numarasını arayın')).toBeNull();
  });
});

describe('mergeMessages', () => {
  it('aynı id’yi ikinci kez eklemez ve zamana göre sıralar', () => {
    const existing = [msg('1', 'A', 10), msg('2', 'A', 30)];
    const merged = mergeMessages(existing, [msg('2', 'A', 30), msg('3', 'B', 20)]);
    expect(merged.map((m) => m.id)).toEqual(['1', '3', '2']);
  });

  it('yeni mesaj yoksa aynı diziyi döndürür', () => {
    const existing = [msg('1', 'A', 10)];
    expect(mergeMessages(existing, [msg('1', 'A', 10)])).toBe(existing);
  });
});

describe('groupThreads', () => {
  it('aynı göndericiyi tek sohbette toplar, en yeni sohbeti üste koyar', () => {
    const threads = groupThreads(
      [
        msg('1', 'AKBANK', 10),
        msg('2', '+905551112233', 20),
        msg('3', 'Akbank', 30),
        msg('4', '05551112233', 15),
      ],
      {}
    );
    expect(threads).toHaveLength(2);
    expect(threads[0].key).toBe(threadKey('AKBANK'));
    expect(threads[0].messages.map((m) => m.id)).toEqual(['1', '3']);
    expect(threads[1].messages.map((m) => m.id)).toEqual(['4', '2']);
  });

  it('sohbete en yeni kişi adını verir, adsız eski mesajlar sohbeti bölmez', () => {
    const [thread] = groupThreads(
      [
        msg('1', '05551112233', 10),
        { ...msg('2', '+905551112233', 20), name: 'Ahmet' },
        { ...msg('3', '+905551112233', 30), name: 'Ahmet Yılmaz' },
        msg('4', '+905551112233', 40),
      ],
      {}
    );
    expect(thread.messages).toHaveLength(4);
    expect(thread.name).toBe('Ahmet Yılmaz');
    expect(thread.from).toBe('+905551112233');
    expect(displayName(thread)).toBe('Ahmet Yılmaz');
  });

  it('adı olmayan sohbette numarayı gösterir', () => {
    const [thread] = groupThreads([msg('1', 'AKBANK', 10)], {});
    expect(thread.name).toBeUndefined();
    expect(displayName(thread)).toBe('AKBANK');
  });

  it('son okunma zamanından sonraki mesajları okunmamış sayar', () => {
    const [thread] = groupThreads([msg('1', 'A', 10), msg('2', 'A', 20), msg('3', 'A', 30)], {
      [threadKey('A')]: 20,
    });
    expect(thread.unread).toBe(1);
  });
});
