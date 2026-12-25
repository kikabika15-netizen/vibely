import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { SupabaseClient, User } from '@supabase/supabase-js';

type Room = { id: number; name: string; is_private: boolean; owner_user_id: string | null };
type RoomMember = { room_id: number; user_id: string; role: 'owner' | 'host' | 'member' };
type RoomMessage = { id: string; room_id: number; sender_id: string; content: string; created_at: string };
type Person = { id: string; username: string; display_name: string };
const AUDIO_PREFIX = '::VIBELY_ROOM_AUDIO::';

export default function RoomSystem({ db, user }: { db: SupabaseClient; user: User }) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [memberships, setMemberships] = useState<RoomMember[]>([]);
  const [active, setActive] = useState<Room | null>(null);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [people, setPeople] = useState<Record<string, Person>>({});
  const [text, setText] = useState('');
  const [candidates, setCandidates] = useState<Person[]>([]);
  const [inviteId, setInviteId] = useState('');
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);

  async function refresh() {
    const [{ data: roomRows, error: roomError }, { data: memberRows, error: memberError }] = await Promise.all([
      db.from('vibely_rooms').select('*').order('id'),
      db.from('vibely_room_members').select('*').eq('user_id', user.id),
    ]);
    if (roomError) throw roomError;
    if (memberError) throw memberError;
    setRooms((roomRows ?? []) as Room[]);
    setMemberships((memberRows ?? []) as RoomMember[]);
  }

  useEffect(() => { void refresh().catch((e) => alert(e.message)); }, [db, user.id]);
  useEffect(() => {
    if (!active) return;
    const channel = db.channel(`vibely-room-${active.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vibely_room_messages', filter: `room_id=eq.${active.id}` }, () => { void reloadMessages(); })
      .subscribe();
    return () => { void db.removeChannel(channel); };
  }, [db, active?.id]);

  async function openRoom(room: Room) {
    setBusy(true);
    try {
      const { error: joinError } = await db.rpc('vibely_join_room', { p_room_id: room.id });
      if (joinError) throw joinError;
      setActive(room);
      const [{ data: messageRows, error: messageError }, { data: memberRows, error: memberError }] = await Promise.all([
        db.from('vibely_room_messages').select('*').eq('room_id', room.id).order('created_at', { ascending: true }).limit(300),
        db.from('vibely_room_members').select('*').eq('room_id', room.id),
      ]);
      if (messageError) throw messageError;
      if (memberError) throw memberError;
      setMessages((messageRows ?? []) as RoomMessage[]);
      setMembers((memberRows ?? []) as RoomMember[]);
      const ids = [...new Set((memberRows ?? []).map((m: RoomMember) => m.user_id))];
      if (ids.length) {
        const { data: profiles, error } = await db.from('profiles').select('id,username,display_name').in('id', ids);
        if (error) throw error;
        setPeople(Object.fromEntries(((profiles ?? []) as Person[]).map((p) => [p.id, p])));
      }
      await refresh();
    } catch (e) { alert(e instanceof Error ? e.message : 'تعذر فتح الغرفة'); }
    finally { setBusy(false); }
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    if (!active || !text.trim()) return;
    const { error } = await db.from('vibely_room_messages').insert({ room_id: active.id, sender_id: user.id, content: text.trim() });
    if (error) { alert(error.message); return; }
    setText('');
    await reloadMessages();
  }

  async function reloadMessages() {
    if (!active) return;
    const { data, error } = await db.from('vibely_room_messages').select('*').eq('room_id', active.id).order('created_at', { ascending: true }).limit(300);
    if (error) alert(error.message); else setMessages((data ?? []) as RoomMessage[]);
  }

  async function togglePrivacy() {
    if (!active) return;
    const { error } = await db.rpc('vibely_set_room_privacy', { p_room_id: active.id, p_private: !active.is_private });
    if (error) { alert(error.message); return; }
    const next = { ...active, is_private: !active.is_private };
    setActive(next); setRooms((old) => old.map((r) => r.id === next.id ? next : r));
  }

  async function loadCandidates() {
    const { data, error } = await db.from('profiles').select('id,username,display_name').neq('id', user.id).order('username').limit(100);
    if (error) alert(error.message); else setCandidates((data ?? []) as Person[]);
  }

  async function invite() {
    if (!active || !inviteId) return;
    const { error } = await db.rpc('vibely_invite_to_room', { p_room_id: active.id, p_user_id: inviteId });
    if (error) { alert(error.message); return; }
    setInviteId('');
    await openRoom(active);
  }

  async function ban(memberId: string) {
    if (!active || !window.confirm('هل تريد طرد هذا العضو وحظره نهائياً من هذه الغرفة؟')) return;
    const { error } = await db.rpc('vibely_ban_from_room', { p_room_id: active.id, p_user_id: memberId, p_reason: 'حظر بواسطة رئيس الغرفة' });
    if (error) { alert(error.message); return; }
    await openRoom(active);
  }

  async function toggleRecording() {
    if (!active) return;
    if (recording && recorder.current) { recorder.current.stop(); setRecording(false); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { alert('التسجيل الصوتي غير مدعوم في هذا المتصفح'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream); chunks.current = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: rec.mimeType || 'audio/webm' });
        if (blob.size) {
          const path = `${user.id}/rooms/${active.id}/${crypto.randomUUID()}.webm`;
          const { error: uploadError } = await db.storage.from('vibely-media').upload(path, blob, { contentType: blob.type || 'audio/webm' });
          if (uploadError) { alert(uploadError.message); return; }
          const { error } = await db.from('vibely_room_messages').insert({ room_id: active.id, sender_id: user.id, content: `${AUDIO_PREFIX}${path}` });
          if (error) alert(error.message); else await reloadMessages();
        }
        recorder.current = null;
      };
      recorder.current = rec; rec.start(); setRecording(true);
    } catch (e) { alert(e instanceof Error ? e.message : 'تعذر بدء التسجيل'); }
  }

  async function renderAudio(path: string) {
    const { data, error } = await db.storage.from('vibely-media').createSignedUrl(path, 3600);
    if (error) { alert(error.message); return; }
    const audio = new Audio(data.signedUrl); void audio.play();
  }

  const myRole = members.find((m) => m.user_id === user.id)?.role ?? memberships.find((m) => m.room_id === active?.id)?.role;
  const canManage = myRole === 'host' || myRole === 'owner';

  return <section className="vibely-rooms">
    <header className="vibely-rooms-head"><div><h2>🎙️ غرف الدردشة</h2><p>10 غرف ثابتة • كتابية وصوتية</p></div><button type="button" onClick={() => void refresh()}>تحديث</button></header>
    <div className="vibely-room-grid">
      {rooms.map((room) => <button type="button" key={room.id} className={`vibely-room-card ${active?.id === room.id ? 'active' : ''}`} onClick={() => void openRoom(room)} disabled={busy}>
        <strong>{room.name}</strong><span>{room.id === 1 ? '👑 غرفة المالكة' : room.is_private ? '🔒 خاصة' : '🌐 عامة'}</span>
        <small>{memberships.some((m) => m.room_id === room.id) ? 'عضو' : room.id === 1 ? 'مخصصة للمالكة' : 'ادخل لتصبح أول رئيس إذا كانت فارغة'}</small>
      </button>)}
    </div>
    {active && <div className="vibely-room-chat">
      <div className="vibely-room-toolbar"><div><h3>{active.name}</h3><span>{active.is_private ? '🔒 غرفة خاصة' : '🌐 غرفة عامة'} · {members.length} عضو</span></div>
        <button type="button" onClick={() => void openRoom(active)}>تحديث</button>
        {canManage && <button type="button" onClick={() => void togglePrivacy()}>{active.is_private ? 'جعلها عامة' : 'جعلها خاصة'}</button>}
      </div>
      {canManage && <div className="vibely-room-admin"><strong>إدارة الغرفة</strong><div className="vibely-room-invite"><select value={inviteId} onFocus={() => void loadCandidates()} onChange={(e) => setInviteId(e.target.value)}><option value="">اختر عضواً لدعوته</option>{candidates.map((p) => <option key={p.id} value={p.id}>{p.display_name || p.username} (@{p.username})</option>)}</select><button type="button" disabled={!inviteId} onClick={() => void invite()}>دعوة</button></div>
        {members.filter((m) => m.user_id !== user.id && m.role === 'member').map((m) => <div className="vibely-room-member" key={m.user_id}><span>{people[m.user_id]?.display_name || people[m.user_id]?.username || 'عضو'}</span><button type="button" onClick={() => void ban(m.user_id)}>طرد وحظر نهائي</button></div>)}
      </div>}
      <div className="vibely-room-members"><b>الأعضاء:</b> {members.map((m) => `${people[m.user_id]?.display_name || people[m.user_id]?.username || 'عضو'}${m.role === 'host' ? ' 👑' : m.role === 'owner' ? ' ⭐' : ''}`).join('، ')}</div>
      <div className="vibely-room-feed">{messages.map((m) => <article className={`vibely-room-message ${m.sender_id === user.id ? 'mine' : ''}`} key={m.id}><b>{people[m.sender_id]?.username || (m.sender_id === user.id ? 'أنت' : 'عضو')}</b>{m.content.startsWith(AUDIO_PREFIX) ? <button type="button" onClick={() => void renderAudio(m.content.slice(AUDIO_PREFIX.length))}>▶ تشغيل التسجيل الصوتي</button> : <p>{m.content}</p>}<small>{new Date(m.created_at).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' })}</small></article>)}{messages.length === 0 && <p className="muted">لا توجد رسائل بعد. ابدأ الحديث 👋</p>}</div>
      <form className="vibely-room-compose" onSubmit={sendMessage}><button type="button" className={recording ? 'recording' : ''} onClick={() => void toggleRecording()}>{recording ? '■ إيقاف' : '🎙 تسجيل'}</button><input value={text} onChange={(e) => setText(e.target.value)} placeholder="اكتب رسالة في الغرفة..."/><button type="submit" disabled={!text.trim()}>إرسال</button></form>
    </div>}
  </section>;
}
