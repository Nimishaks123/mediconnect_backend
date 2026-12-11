import { GetWalletTransactionsDTO } from "@application/dtos/wallet/GetWalletTransactionsDTO";
import { WalletTransaction } from "@domain/entities/WalletTransaction";

export interface IGetWalletTransactionsUseCase {
  execute(
    dto: GetWalletTransactionsDTO
  ): Promise<{
    transactions: WalletTransaction[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }>;
}