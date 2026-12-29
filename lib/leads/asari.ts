// Lead (klient typu "Lead") w ASARI CRM. Nigdy nie rzuca; limit 5 s.
// Zwraca ID klienta w ASARI albo null.
// TODO: pełna treść zgłoszenia w ASARI — dokumentacja w repo nie opisuje pola notatki
// w customer/create; do potwierdzenia w dokumentacji panelu ASARI (SPEC §1.3 krok 6).
export async function createAsariLead(lead: {
  name: string;
  phone: string;
  email?: string;
}): Promise<string | null> {
  const userId = process.env.ASARI_USER_ID;
  const token = process.env.ASARI_TOKEN;
  if (!userId || !token) return null;

  try {
    const nameParts = lead.name.trim().split(/\s+/);
    const params = new URLSearchParams();
    params.set("customerType", "Lead");
    params.set("firstName", nameParts[0] || lead.name);
    if (nameParts.length > 1) params.set("lastName", nameParts.slice(1).join(" "));
    params.set("customerFrom", "Internet");
    params.set("phones[0].phoneNumber", lead.phone);
    if (lead.email) params.set("emails[0].email", lead.email);

    const res = await fetch("https://api.asari.pro/site/customer/create", {
      method: "POST",
      headers: {
        SiteAuth: `${userId}:${token}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      console.warn("[ASARI lead] HTTP", res.status, await res.text());
      return null;
    }
    const json = await res.json();
    if (json.success) {
      console.log("[ASARI lead] created customer id:", json.data);
      // ASARI zwraca `data: { id }`. Samo ID też przyjmujemy; bez ID — null, a nie tekst „undefined”.
      const id = json.data?.id ?? json.data;
      return typeof id === "number" || typeof id === "string" ? String(id) : null;
    }
    console.warn("[ASARI lead] API error:", json.error);
  } catch (err) {
    console.warn("[ASARI lead] request failed:", err);
  }
  return null;
}
