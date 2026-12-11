export interface ICreateWalletTopupSessionUseCase {
  execute(
    userId: string,
    amount: number
  ): Promise<{
    checkoutUrl: string;
    transactionRef: string;
  }>;
}