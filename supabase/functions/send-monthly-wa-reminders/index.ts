type Bill = { id: number; periode: string; total_tagihan: number | string; status: string; kavling_id: number | string }
type Resident = { id: string; full_name: string | null; phone: string | null; kavling_id: number | string | null }
type Payment = { tagihan_id: number | string; nominal: number | string; tanggal_bayar: string }
type Kavling = { id: number | string; kode_kavling: string }
type AnnualReceipt = { nominal: number | string; tagihan?: { kavling_id: number | string } | Array<{ kavling_id: number | string }> }

const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, x-cron-secret', 'Content-Type': 'application/json' }
const json = (status: number, value: Record<string, unknown>) => new Response(JSON.stringify(value), { status, headers })
const amount = (value: unknown) => Number(value) || 0
const rupiah = (value: number) => Math.round(value).toLocaleString('id-ID')
const inFilter = (values: (string | number)[]) => `in.(${values.map(String).join(',')})`

function jakartaDate() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  const part = (name: string) => parts.find((item) => item.type === name)!.value
  const year = part('year')
  const month = part('month')
  const day = part('day')
  return { year, month, today: `${year}-${month}-${day}`, period: `${year}-${month}-01`, yearStart: `${year}-01-01`, nextYear: `${Number(year) + 1}-01-01` }
}

function normalizePhone(input: string) {
  let phone = input.replace(/\D/g, '')
  if (phone.startsWith('0')) phone = `62${phone.slice(1)}`
  else if (!phone.startsWith('62')) phone = `62${phone}`
  return phone.length >= 10 && phone.length <= 15 ? phone : null
}

function secureEqual(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers })
  if (request.method !== 'POST') return json(405, { error: 'Method not allowed' })

  const cronSecret = Deno.env.get('CRON_SECRET') ?? ''
  if (!secureEqual(request.headers.get('x-cron-secret') ?? '', cronSecret)) return json(401, { error: 'Unauthorized' })
  const input = await request.json().catch(() => ({})) as Record<string, unknown>
  const testProfileId = typeof input.test_profile_id === 'string' ? input.test_profile_id : null
  const testPhoneInput = typeof input.test_phone === 'string' ? input.test_phone : null
  const testPhone = testPhoneInput ? normalizePhone(testPhoneInput) : null
  const testMode = Boolean(testProfileId)
  if (Boolean(testProfileId) !== Boolean(testPhoneInput)) return json(400, { error: 'Mode uji harus menyertakan test_profile_id dan test_phone sekaligus.' })
  if (testMode && !/^[0-9a-f-]{36}$/i.test(testProfileId!)) return json(400, { error: 'test_profile_id bukan UUID yang valid.' })
  if (testPhoneInput && !testPhone) return json(400, { error: 'Nomor test_phone tidak valid.' })
  const projectUrl = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const waToken = Deno.env.get('WA_ACCESS_TOKEN')
  const phoneNumberId = Deno.env.get('WA_PHONE_NUMBER_ID')
  const templateName = Deno.env.get('WA_TEMPLATE_NAME')
  const language = Deno.env.get('WA_TEMPLATE_LANGUAGE') ?? 'id'
  const graphVersion = Deno.env.get('WA_GRAPH_API_VERSION') ?? 'v27.0'
  if (!projectUrl || !serviceKey || !waToken || !phoneNumberId || !templateName || !cronSecret) return json(500, { error: 'Secret Supabase/WhatsApp belum lengkap.' })

  const rest = async <T>(table: string, query: Record<string, string>, method = 'GET', payload?: unknown, prefer?: string): Promise<T> => {
    const url = new URL(`/rest/v1/${table}`, projectUrl)
    Object.entries(query).forEach(([key, value]) => url.searchParams.set(key, value))
    const result = await fetch(url, {
      method,
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
    })
    const text = await result.text()
    if (!result.ok) throw new Error(`${table} REST ${result.status}: ${text.slice(0, 400)}`)
    return (text ? JSON.parse(text) : null) as T
  }

  const period = jakartaDate()
  const year = Number(period.year)
  try {
    const residentQuery: Record<string, string> = { select: 'id,full_name,phone,kavling_id', role: 'eq.warga', is_active: 'eq.true', phone: 'not.is.null', kavling_id: 'not.is.null', limit: '2000' }
    if (testMode) residentQuery.id = `eq.${testProfileId}`
    else residentQuery.whatsapp_opt_in = 'eq.true'
    if (testPhone) delete residentQuery.phone
    const [residents, yearlyBills, openBills] = await Promise.all([
      rest<Resident[]>('profiles', residentQuery),
      rest<Bill[]>('tagihans', { select: 'id,periode,total_tagihan,status,kavling_id', and: `(periode.gte.${period.yearStart},periode.lt.${period.nextYear})`, status: 'neq.dibatalkan', limit: '5000' }),
      rest<Bill[]>('tagihans', { select: 'id,periode,total_tagihan,status,kavling_id', periode: `lte.${period.today}`, status: 'in.(belum_bayar,sebagian)', limit: '5000' }),
    ])
    const monthlyBills = yearlyBills.filter((bill) => bill.periode.slice(0, 7) === `${period.year}-${period.month}`)
    const monthlyBilledUnits = new Set(monthlyBills.map((bill) => String(bill.kavling_id)))
    const messageResidents = residents.filter((resident) => resident.kavling_id !== null && monthlyBilledUnits.has(String(resident.kavling_id)))
    const units = [...new Set(messageResidents.map((resident) => resident.kavling_id).filter((id): id is string | number => id !== null))]
    if (!units.length) return json(200, { period: period.period, sent: 0, skipped: residents.length, failed: 0 })
    const kavlings = await rest<Kavling[]>('kavlings', { select: 'id,kode_kavling', id: inFilter(units), limit: '2000' })
    const unitNames = new Map(kavlings.map((unit) => [String(unit.id), unit.kode_kavling]))
    const billIds = [...new Set([...yearlyBills, ...openBills].map((bill) => bill.id))]
    const payments: Payment[] = []
    for (let i = 0; i < billIds.length; i += 100) {
      payments.push(...await rest<Payment[]>('pembayarans', { select: 'tagihan_id,nominal,tanggal_bayar', tagihan_id: inFilter(billIds.slice(i, i + 100)), status: 'eq.disetujui', limit: '5000' }))
    }
    const paidPerBill = new Map<string, number>()
    for (const payment of payments) {
      const id = String(payment.tagihan_id)
      paidPerBill.set(id, (paidPerBill.get(id) ?? 0) + amount(payment.nominal))
    }
    const fallbackAnnualPaidPerUnit = new Map<string, number>()
    const yearlyBillById = new Map(yearlyBills.map((bill) => [String(bill.id), bill]))
    for (const payment of payments) {
      if (payment.tanggal_bayar < period.yearStart || payment.tanggal_bayar >= period.nextYear) continue
      const bill = yearlyBillById.get(String(payment.tagihan_id))
      if (bill) {
        const unitId = String(bill.kavling_id)
        fallbackAnnualPaidPerUnit.set(unitId, (fallbackAnnualPaidPerUnit.get(unitId) ?? 0) + amount(payment.nominal))
      }
    }
    const annualReceipts = await rest<AnnualReceipt[]>('pembayarans', {
      select: 'nominal,tagihan:tagihans!inner(kavling_id)', status: 'eq.disetujui',
      and: `(tanggal_bayar.gte.${period.yearStart},tanggal_bayar.lt.${period.nextYear})`, limit: '10000',
    }).catch(() => [])
    const annualPaidPerUnit = annualReceipts.length ? new Map<string, number>() : fallbackAnnualPaidPerUnit
    for (const receipt of annualReceipts) {
      const linked = Array.isArray(receipt.tagihan) ? receipt.tagihan[0] : receipt.tagihan
      if (linked) {
        const unitId = String(linked.kavling_id)
        annualPaidPerUnit.set(unitId, (annualPaidPerUnit.get(unitId) ?? 0) + amount(receipt.nominal))
      }
    }

    let sent = 0, skipped = residents.length - messageResidents.length, failed = 0
    for (const resident of messageResidents) {
      const phone = testMode && testPhone ? testPhone : normalizePhone(resident.phone ?? '')
      if (!phone || resident.kavling_id === null) { skipped++; continue }
      const unitId = String(resident.kavling_id)
      if (!testMode) {
      const reservation = await rest<Array<{ id: number }>>('wa_reminder_logs', { on_conflict: 'recipient_profile_id,periode' }, 'POST', {
        recipient_profile_id: resident.id, recipient_phone: phone, periode: period.period, status: 'processing', error_message: null,
      }, 'resolution=ignore-duplicates,return=representation')
      if (!reservation.length) {
        const previous = await rest<Array<{ status: string }>>('wa_reminder_logs', { select: 'status', recipient_profile_id: `eq.${resident.id}`, periode: `eq.${period.period}`, limit: '1' })
        if (previous[0]?.status !== 'failed') { skipped++; continue }
        const claimed = await rest<Array<{ id: number }>>('wa_reminder_logs', { recipient_profile_id: `eq.${resident.id}`, periode: `eq.${period.period}`, status: 'eq.failed' }, 'PATCH', {
          status: 'processing', recipient_phone: phone, error_message: null, response: null,
        }, 'return=representation')
        if (!claimed.length) { skipped++; continue }
      }
      }

      const annualBillsForUnit = yearlyBills.filter((bill) => String(bill.kavling_id) === unitId)
      const openBillsForUnit = openBills.filter((bill) => String(bill.kavling_id) === unitId)
      const totalMonth = monthlyBills.filter((bill) => String(bill.kavling_id) === unitId).reduce((sum, bill) => sum + amount(bill.total_tagihan), 0)
      const amountDue = openBillsForUnit.reduce((sum, bill) => sum + Math.max(0, amount(bill.total_tagihan) - (paidPerBill.get(String(bill.id)) ?? 0)), 0)
      const totalYearBills = annualBillsForUnit.reduce((sum, bill) => sum + amount(bill.total_tagihan), 0)
      const totalYearPayments = annualPaidPerUnit.get(unitId) ?? 0
      const credit = Math.max(0, totalYearPayments - totalYearBills)
      const periodLabel = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', month: 'long', year: 'numeric' }).format(new Date(`${period.period}T00:00:00+07:00`))

      try {
        const waResponse = await fetch(`https://graph.facebook.com/${graphVersion}/${phoneNumberId}/messages`, {
          method: 'POST', headers: { Authorization: `Bearer ${waToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messaging_product: 'whatsapp', recipient_type: 'individual', to: phone, type: 'template',
            template: { name: templateName, language: { code: language }, components: [{ type: 'body', parameters: [
              { type: 'text', text: resident.full_name || 'Warga SMR' },
              { type: 'text', text: unitNames.get(unitId) || unitId },
              { type: 'text', text: periodLabel },
              { type: 'text', text: rupiah(totalMonth) },
              { type: 'text', text: rupiah(amountDue) },
              { type: 'text', text: rupiah(totalYearPayments) },
              { type: 'text', text: rupiah(totalYearBills) },
              { type: 'text', text: rupiah(credit) },
            ] }] },
          }),
        })
        const result = await waResponse.json().catch(() => ({})) as Record<string, unknown>
        if (!waResponse.ok) throw new Error(JSON.stringify(result).slice(0, 400))
        const messages = result.messages as Array<{ id?: string }> | undefined
        if (!testMode) await rest('wa_reminder_logs', { recipient_profile_id: `eq.${resident.id}`, periode: `eq.${period.period}` }, 'PATCH', {
          status: 'sent', provider_message_id: messages?.[0]?.id ?? null, response: result, sent_at: new Date().toISOString(), error_message: null,
        }, 'return=minimal')
        sent++
      } catch (error) {
        failed++
        if (!testMode) await rest('wa_reminder_logs', { recipient_profile_id: `eq.${resident.id}`, periode: `eq.${period.period}` }, 'PATCH', {
          status: 'failed', error_message: String(error).slice(0, 400),
        }, 'return=minimal').catch(() => undefined)
      }
    }
    return json(200, { period: period.period, testMode, sent, skipped, failed })
  } catch (error) {
    console.error('monthly WhatsApp reminder failed', error)
    return json(500, { error: 'Pengiriman gagal. Periksa log Edge Function untuk rincian.' })
  }
})
