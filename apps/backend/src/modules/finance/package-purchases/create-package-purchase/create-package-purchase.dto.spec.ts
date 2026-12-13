import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { PaymentMethod } from '@prisma/client';
import { CreatePackagePurchaseDto } from './create-package-purchase.dto';

const request = {
  idempotencyKey: '00000000-0000-4000-a000-000000000001',
  packageId: '00000000-0000-4000-a000-000000000002',
  clientId: '00000000-0000-4000-a000-000000000003',
  branchId: '00000000-0000-4000-a000-000000000004',
  method: PaymentMethod.CASH,
};

describe.each([false, true])('CreatePackagePurchaseDto (implicit conversion %s)', (enableImplicitConversion) => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: { enableImplicitConversion },
  });
  const parse = (body: object) => pipe.transform(body, { type: 'body', metatype: CreatePackagePurchaseDto });

  it('keeps requests that omit the assertion valid', async () => {
    await expect(parse(request)).resolves.toMatchObject(request);
  });

  it.each([0, 41_400, Number.MAX_SAFE_INTEGER])('accepts a nonnegative safe integer JSON number: %s', async (expectedTotalHalalas) => {
    await expect(parse({ ...request, expectedTotalHalalas })).resolves.toMatchObject({ expectedTotalHalalas });
  });

  it.each([null, '41400', '', 'bad', true, false, {}, [], -1, 1.5, Number.MAX_SAFE_INTEGER + 1, Infinity, NaN])(
    'rejects malformed price assertion: %p', async (expectedTotalHalalas) => {
      await expect(parse({ ...request, expectedTotalHalalas })).rejects.toBeInstanceOf(BadRequestException);
    },
  );
});
