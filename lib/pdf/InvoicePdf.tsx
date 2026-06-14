import path from "node:path";
import {
  Document,
  Page,
  View,
  Text,
  Image,
  StyleSheet,
  Font,
} from "@react-pdf/renderer";
import { computeTotals, formatMoney } from "@/lib/invoice/totals";
import type { Invoice } from "@/lib/invoice/schema";

/* react-pdf is a parallel renderer (its own flexbox subset) — NOT the DOM
   invoice. Both consume one Invoice + computeTotals. A static Noto Sans weight
   is registered because the core PDF fonts lack the ₹ glyph (U+20B9). */

Font.register({
  family: "Noto Sans",
  fonts: [
    { src: path.join(process.cwd(), "assets/fonts/NotoSans-Regular.ttf") },
    {
      src: path.join(process.cwd(), "assets/fonts/NotoSans-Bold.ttf"),
      fontWeight: "bold",
    },
  ],
});

const C = {
  ink: "#3a3530",
  ink2: "#6b6258",
  ink3: "#8a8175",
  line: "#e7e2da",
  accent: "#bf6038",
};

const s = StyleSheet.create({
  page: {
    fontFamily: "Noto Sans",
    fontSize: 10,
    color: C.ink,
    padding: 44,
    lineHeight: 1.45,
  },
  between: { flexDirection: "row", justifyContent: "space-between" },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: C.accent,
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    textAlign: "center",
    paddingTop: 9,
    marginBottom: 8,
  },
  bizName: { fontSize: 15, fontWeight: "bold" },
  meta: { fontSize: 9, color: C.ink2 },
  title: { fontSize: 22, fontWeight: "bold", letterSpacing: 2, textAlign: "right" },
  metaRow: { flexDirection: "row", justifyContent: "flex-end", gap: 12, marginTop: 3 },
  metaK: { fontSize: 9, color: C.ink2 },
  metaV: { fontSize: 9, fontWeight: "bold", width: 90, textAlign: "right" },
  lbl: { fontSize: 8, color: C.ink3, letterSpacing: 1, textTransform: "uppercase", marginBottom: 4 },
  parties: { flexDirection: "row", justifyContent: "space-between", marginTop: 26 },
  amount: { fontSize: 18, fontWeight: "bold", color: C.accent },
  table: { marginTop: 24 },
  thead: {
    flexDirection: "row",
    borderBottomWidth: 1.5,
    borderBottomColor: C.ink,
    paddingBottom: 5,
  },
  th: { fontSize: 8, color: C.ink2, textTransform: "uppercase", letterSpacing: 0.5 },
  tr: { flexDirection: "row", paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: C.line },
  cDesc: { flex: 1 },
  cQty: { width: 50, textAlign: "right" },
  cRate: { width: 80, textAlign: "right" },
  cAmt: { width: 90, textAlign: "right" },
  desc: { fontWeight: "bold" },
  descSub: { fontSize: 8, color: C.ink3 },
  foot: { flexDirection: "row", justifyContent: "space-between", marginTop: 22 },
  totals: { width: 220 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  grandRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1.5,
    borderTopColor: C.ink,
  },
  grandK: { fontSize: 11, fontWeight: "bold", textTransform: "uppercase", letterSpacing: 1 },
  grandV: { fontSize: 15, fontWeight: "bold", color: C.accent },
  thanks: { marginTop: 34, paddingTop: 14, borderTopWidth: 1, borderTopColor: C.line, color: C.ink3, fontSize: 9 },
});

export function InvoicePdf({ inv }: { inv: Invoice }) {
  const t = computeTotals(inv);
  const biz = inv.business;
  const money = (n: number) => formatMoney(n, inv.currency);

  return (
    <Document
      title={inv.invoiceNumber}
      author={biz.name || "Invoice AI"}
    >
      <Page size="A4" style={s.page}>
        {/* header */}
        <View style={s.head}>
          <View style={{ maxWidth: "55%" }}>
            {biz.logoUrl ? (
              <Image
                src={biz.logoUrl}
                style={{ width: 40, height: 40, borderRadius: 8, marginBottom: 8 }}
              />
            ) : (
              <Text style={s.logo}>{biz.monogram}</Text>
            )}
            <Text style={s.bizName}>{biz.name}</Text>
            {!!biz.role && <Text style={s.meta}>{biz.role}</Text>}
            {!!biz.address && <Text style={s.meta}>{biz.address}</Text>}
            <Text style={s.meta}>
              {[biz.email, biz.phone].filter(Boolean).join("  ·  ")}
            </Text>
          </View>
          <View>
            <Text style={s.title}>INVOICE</Text>
            <View style={s.metaRow}>
              <Text style={s.metaK}>Invoice no.</Text>
              <Text style={s.metaV}>{inv.invoiceNumber}</Text>
            </View>
            <View style={s.metaRow}>
              <Text style={s.metaK}>Issued</Text>
              <Text style={s.metaV}>{inv.issueDate}</Text>
            </View>
            <View style={s.metaRow}>
              <Text style={s.metaK}>Due</Text>
              <Text style={s.metaV}>{inv.dueDate}</Text>
            </View>
          </View>
        </View>

        {/* parties + amount due */}
        <View style={s.parties}>
          <View style={{ maxWidth: "55%" }}>
            <Text style={s.lbl}>Billed to</Text>
            <Text style={{ fontWeight: "bold" }}>{inv.client.name || "—"}</Text>
            {!!inv.client.address && <Text style={s.meta}>{inv.client.address}</Text>}
            {!!inv.client.email && <Text style={s.meta}>{inv.client.email}</Text>}
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.lbl}>Amount due</Text>
            <Text style={s.amount}>{money(t.total)}</Text>
            <Text style={[s.meta, { marginTop: 2 }]}>by {inv.dueDate}</Text>
          </View>
        </View>

        {/* line items */}
        <View style={s.table}>
          <View style={s.thead}>
            <Text style={[s.th, s.cDesc]}>Description</Text>
            <Text style={[s.th, s.cQty]}>Qty</Text>
            <Text style={[s.th, s.cRate]}>Rate</Text>
            <Text style={[s.th, s.cAmt]}>Amount</Text>
          </View>
          {inv.lineItems.map((li) => (
            <View style={s.tr} key={li.id}>
              <View style={s.cDesc}>
                <Text style={s.desc}>{li.description}</Text>
                {!!li.detail && <Text style={s.descSub}>{li.detail}</Text>}
              </View>
              <Text style={s.cQty}>{li.quantity}</Text>
              <Text style={s.cRate}>{money(li.unitPrice)}</Text>
              <Text style={s.cAmt}>
                {money((Number(li.quantity) || 0) * (Number(li.unitPrice) || 0))}
              </Text>
            </View>
          ))}
        </View>

        {/* totals + terms */}
        <View style={s.foot}>
          <View style={{ maxWidth: "50%" }}>
            {!!inv.notes && (
              <>
                <Text style={s.lbl}>Payment terms</Text>
                <Text style={s.meta}>{inv.notes}</Text>
              </>
            )}
          </View>
          <View style={s.totals}>
            <View style={s.totalRow}>
              <Text style={s.metaK}>Subtotal</Text>
              <Text>{money(t.subtotal)}</Text>
            </View>
            <View style={s.totalRow}>
              <Text style={s.metaK}>
                {inv.taxLabel} ({inv.taxRate}%)
              </Text>
              <Text>{money(t.tax)}</Text>
            </View>
            <View style={s.grandRow}>
              <Text style={s.grandK}>Total</Text>
              <Text style={s.grandV}>{money(t.total)}</Text>
            </View>
          </View>
        </View>

        <Text style={s.thanks}>Made with Invoice AI</Text>
      </Page>
    </Document>
  );
}
