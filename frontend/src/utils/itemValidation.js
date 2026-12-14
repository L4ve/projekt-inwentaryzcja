export function validateItem(data) {
  const errors = [];

  const inventoryNumber = typeof data?.inventory_number === "string" ? data.inventory_number.trim() : "";
  if (inventoryNumber === "") {
    errors.push("Numer inwentarzowy jest wymagany.");
  } else if (inventoryNumber.startsWith("-")) {
    errors.push("Numer inwentarzowy nie może zaczynać się od myślnika.");
  }

  const price = data?.purchase_price;
  if (price !== null && price !== undefined) {
    if (typeof price !== "number" || Number.isNaN(price)) {
      errors.push("Cena musi być liczbą.");
    } else if (price < 0) {
      errors.push("Cena nie może być ujemna.");
    }
  }

  return errors;
}
