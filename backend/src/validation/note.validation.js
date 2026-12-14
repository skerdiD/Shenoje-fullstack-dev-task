
import { z } from 'zod';
import { AppError } from '../errors/AppError.js';

const updateNoteSchema = z
  .object({
    title: z
      .string({
        invalid_type_error: 'Titulli duhet të jetë tekst.',
      })
      .trim()
      .min(1, 'Titulli nuk mund të jetë bosh.')
      .max(200, 'Titulli nuk mund të ketë më shumë se 200 karaktere.')
      .refine(
        (value) => !value.includes('\u0000'),
        'Titulli përmban karaktere të pavlefshme.'
      )
      .optional(),

    body: z
      .string({
        invalid_type_error: 'Përmbajtja duhet të jetë tekst.',
      })
      .max(50000, 'Përmbajtja nuk mund të ketë më shumë se 50,000 karaktere.')
      .refine(
        (value) => !value.includes('\u0000'),
        'Përmbajtja përmban karaktere të pavlefshme.'
      )
      .optional(),
  }, {
    invalid_type_error: 'Të dhënat duhet të jenë një objekt JSON.',
    required_error: 'Të dhënat e kërkesës mungojnë.',
  })
  .strict('Kërkesa përmban fusha të palejuara.')
  .refine(
    (data) => data.title !== undefined || data.body !== undefined,
    {
      message: 'Duhet të përditësoni të paktën titullin ose përmbajtjen.',
    }
  );

export function validateNoteUpdate(value) {
  const result = updateNoteSchema.safeParse(value);

  if (!result.success) {
    const { fieldErrors, formErrors } = result.error.flatten();

    throw new AppError(
      400,
      formErrors[0] ?? 'Të dhënat e shënimit nuk janë të vlefshme.',
      fieldErrors
    );
  }

  return result.data;
}
