import { TransactionType }
  from "@domain/enums/TransactionType";

import { TransactionSource }
  from "@domain/enums/TransactionSource";

export interface CreateWalletTransactionDTO {

  walletId: string;

  amount: number;

  type: TransactionType;

  source: TransactionSource;

  description: string;

  stripeSessionId?: string;
}