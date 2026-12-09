/**
 * Future-ready integration contracts (Section 9).
 * Interfaces only — intentionally unimplemented in the frontend MVP.
 */

export interface FastApiGateway {
  baseUrl: string;
  healthCheck(): Promise<{ status: 'ok'; version: string }>;
}

export interface MySqlCatalogAdapter {
  syncBooksFromSql(): Promise<number>;
  commitTransaction(loanId: string): Promise<void>;
}

export interface Libsys10AuthorizedBridge {
  // Requires explicit institutional authorization & OPAC credentials
  fetchOpacAvailability(isbn: string): Promise<{ available: number; total: number }>;
}

export interface HardwarePrinterSpooler {
  dispatchJob(jobId: string, otp: string, kioskId: string): Promise<{ spoolId: string }>;
  getPrinterTelemetry(kioskId: string): Promise<{ online: boolean; paperLevelPct: number }>;
}

export interface PaymentGatewayAdapter {
  createOrder(amountInr: number, referenceId: string): Promise<{ orderId: string }>;
  verifySignature(orderId: string, paymentId: string, signature: string): Promise<boolean>;
}

export interface MessagingDispatcher {
  sendEmail(to: string, subject: string, body: string): Promise<void>;
  sendSms(phone: string, text: string): Promise<void>;
  sendPush(userId: string, title: string, body: string): Promise<void>;
}

export interface OcrPipeline {
  extractTextFromScan(file: Blob): Promise<{ text: string; confidence: number }>;
}

export interface AiRecommender {
  rankBooksForUser(userId: string, limit: number): Promise<Array<{ bookId: string; score: number }>>;
}

export interface LibraryChatbot {
  ask(userId: string, question: string): Promise<{ reply: string; citedBookIds: string[] }>;
}

export interface QrShelfLocator {
  resolveQrCode(qrPayload: string): Promise<{ floor: number; rack: string; shelf: string }>;
}

export interface SeatOccupancySensorFeed {
  getLiveSeatOccupancy(): Promise<Record<string, boolean>>;
}
