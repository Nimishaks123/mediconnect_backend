import { WalletTransaction }
  from "@domain/entities/WalletTransaction";

import { CreateWalletTransactionDTO }
  from "@application/dtos/wallet/CreateWalletTransactionDTO";

export interface ICreateWalletTransactionUseCase {

  execute(
    dto: CreateWalletTransactionDTO
  ): Promise<WalletTransaction>;

}