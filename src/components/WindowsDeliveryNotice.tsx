import { Archive, Database, Monitor, PackageCheck } from 'lucide-react';

export default function WindowsDeliveryNotice({ language }: { language: 'is' | 'en' }) {
  const is = language === 'is';
  const capabilities = [
    { icon: Database, title: 'SQLite · pos.db', text: is ? 'Staðbundin innskráning, kassasölur og vaktir' : 'Local sign-in, checkout and shifts' },
    { icon: Archive, title: is ? 'Afritun og breytingasaga' : 'Backups and change history', text: is ? 'Eldri gagnamappa varðveitt við nafnbreytingu' : 'Existing data directory preserved during rebranding' },
    { icon: PackageCheck, title: 'Windows · NSIS · x64', text: is ? 'Prófunarútgáfa 0.1.1 · smíði óstaðfest' : 'Test version 0.1.1 · build unverified' },
  ];
  return <section className="overflow-hidden rounded-2xl border bg-card">
    <div className="flex items-start gap-4 bg-primary/5 p-5">
      <span className="rounded-xl bg-primary/10 p-3 text-primary"><Monitor size={24} /></span>
      <div><h3 className="text-base font-semibold">Skaga Kassi · Windows</h3><p className="mt-2 text-xs leading-relaxed text-muted-foreground">{is ? 'Skaga Kassi er staðbundið Windows-forrit, aðskilið frá þessu vefsvæði. Nýja nafnið breytir ekki vistunarstað eldri gagna.' : 'Skaga Kassi is a local Windows application, separate from this web workspace. Rebranding does not change where existing data is stored.'}</p></div>
    </div>
    <div className="grid gap-3 p-5 sm:grid-cols-3">{capabilities.map(item => <div key={item.title} className="rounded-xl border bg-background p-4"><item.icon size={19} className="mb-3 text-primary" /><p className="text-xs font-semibold">{item.title}</p><p className="mt-2 text-xs leading-relaxed text-muted-foreground">{item.text}</p></div>)}</div>
    <div className="space-y-2 border-t px-5 py-4 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
      <p className="font-semibold">{is ? 'Prófunarniðurhal ekki enn tiltækt' : 'Test download not yet available'}</p>
      <p>{is ? 'Nýjasta smíðitilraun stöðvaðist á tímamörkum við undirbúning prófunarumhverfis. Engin varðveitt Skaga Kassi 0.1.1 uppsetningarskrá eða staðfest checksum liggur fyrir. Eldri Norður-uppsetning er ekki þessi útgáfa.' : 'The latest build attempt timed out while preparing the verification workspace. No retained Skaga Kassi 0.1.1 installer or verified checksum is available. The earlier installer under the previous name is not this release.'}</p>
      <p>{is ? 'Undirritun, hrein Windows 11 uppsetning, endurræsing án nets, vélbúnaður og varðveisla gagna við uppfærslu bíða prófunar. Prófunarútgáfa er ekki samþykkt fyrir daglegan verslunarrekstur.' : 'Publisher signing, clean Windows 11 installation, offline reboot, hardware and update data preservation remain unverified. A test release is not approved for daily store operation.'}</p>
    </div>
  </section>;
}
