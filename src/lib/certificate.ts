function escapeXml(value: string) {
  return value.replace(
    /[<>&"']/g,
    (character) =>
      ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[character] ??
      character,
  );
}

export function downloadCertificate({
  learnerName,
  courseTitle,
  credentialId,
  verificationCode,
  issuedAt,
  expiresAt,
}: {
  learnerName: string;
  courseTitle: string;
  credentialId: string;
  verificationCode: string;
  issuedAt: string;
  expiresAt?: string | null;
}) {
  const verificationUrl = `${window.location.origin}/verify/${encodeURIComponent(verificationCode)}`;
  const issuedDate = new Intl.DateTimeFormat("en", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(issuedAt));
  const expiryText = expiresAt
    ? `Valid until ${new Intl.DateTimeFormat("en", {
        dateStyle: "long",
        timeZone: "UTC",
      }).format(new Date(expiresAt))}`
    : "No expiration";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="990" viewBox="0 0 1400 990"><rect width="1400" height="990" fill="#fffaf0"/><rect x="48" y="48" width="1304" height="894" fill="none" stroke="#2563a6" stroke-width="2"/><rect x="95" y="95" width="70" height="70" fill="#2563a6"/><text x="113" y="144" font-family="Arial" font-size="42" font-weight="700" fill="#fffaf0">E/</text><text x="195" y="142" font-family="Arial" font-size="32" font-weight="700" fill="#17324d">Elevate Learning</text><text x="95" y="280" font-family="Arial" font-size="20" letter-spacing="5" fill="#2563a6">CERTIFICATE OF COMPLETION</text><text x="95" y="400" font-family="Arial" font-size="62" font-weight="700" fill="#17324d">${escapeXml(learnerName)}</text><text x="95" y="465" font-family="Arial" font-size="24" fill="#526b80">has successfully completed</text><text x="95" y="555" font-family="Arial" font-size="46" font-weight="700" fill="#17324d">${escapeXml(courseTitle)}</text><line x1="95" y1="650" x2="1305" y2="650" stroke="#b4c4d3"/><text x="95" y="725" font-family="Arial" font-size="18" fill="#526b80">CREDENTIAL ID</text><text x="95" y="765" font-family="monospace" font-size="24" fill="#17324d">${escapeXml(credentialId)}</text><text x="95" y="810" font-family="Arial" font-size="16" fill="#526b80">VERIFICATION CODE</text><text x="95" y="838" font-family="monospace" font-size="20" fill="#17324d">${escapeXml(verificationCode)}</text><text x="95" y="866" font-family="Arial" font-size="14" fill="#2563a6">${escapeXml(verificationUrl)}</text><text x="95" y="902" font-family="Arial" font-size="16" fill="#526b80">ISSUED ${escapeXml(issuedDate)} · ${escapeXml(expiryText)}</text><circle cx="1180" cy="810" r="85" fill="#2563a6"/><text x="1180" y="800" text-anchor="middle" font-family="Arial" font-size="18" font-weight="700" fill="#fffaf0">VERIFIED</text><text x="1180" y="830" text-anchor="middle" font-family="Arial" font-size="18" font-weight="700" fill="#fffaf0">LEARNING</text></svg>`;
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `elevate-${credentialId.toLowerCase()}-certificate.svg`;
  anchor.click();
  URL.revokeObjectURL(url);
}
