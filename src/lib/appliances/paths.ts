/** Storage path of an appliance photo in the private 'uploads' bucket. */
export function photoPath(userId: string, propertyId: string, applianceId: string, index: number): string {
  return `${userId}/${propertyId}/${applianceId}/${index}.jpg`;
}

export const MAX_PHOTOS = 3;
