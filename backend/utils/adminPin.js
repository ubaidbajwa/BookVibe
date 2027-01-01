const isValidAdminPin = (value) => {
  const pin = String(value || '');
  return /^\d{6,12}$/.test(pin) && !/^0+$/.test(pin);
};

export { isValidAdminPin };
