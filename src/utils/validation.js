export const discoveryFocusAreas = {
  'data-cleaning': 'Data Cleaning & Pipeline Architecture',
  'ai-llm': 'AI Fine-Tuning & Model Quantization',
  'full-stack': 'Full-Stack Web & Microservices',
  automation: 'Process & Workflow Automation'
};

export const applicationRoles = {
  frontend: 'Frontend Software Engineer',
  backend: 'Backend Software Engineer',
  'ai-data': 'AI & Data Software Engineer'
};

const experienceLevels = {
  '0-2': '0-2 years',
  '3-5': '3-5 years',
  '6-9': '6-9 years',
  '10-plus': '10+ years'
};

const availabilityOptions = {
  immediately: 'Immediately',
  'two-weeks': 'Within 2 weeks',
  'one-month': 'Within 1 month',
  'one-to-three-months': 'Within 1-3 months',
  flexible: 'Flexible'
};

const emailPattern = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/;

function isValidEmail(value) {
  return typeof value === 'string' && value.length <= 254 && emailPattern.test(value);
}

function isValidWebUrl(value) {
  if (!value) return true;
  if (typeof value !== 'string' || value.length > 500) return false;

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateDiscovery(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Please check the request details and try again.' };
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const notes = body.notes === undefined
    ? ''
    : typeof body.notes === 'string'
      ? body.notes.trim()
      : null;
  const scope = discoveryFocusAreas[body.scope];

  if (
    !name ||
    name.length > 120 ||
    !isValidEmail(email) ||
    !scope ||
    notes === null ||
    notes.length > 5000
  ) {
    return { error: 'Please check the request details and try again.' };
  }

  return {
    data: {
      name,
      email,
      scope,
      notes,
      turnstileToken: typeof body['cf-turnstile-response'] === 'string'
        ? body['cf-turnstile-response']
        : ''
    }
  };
}

export function validateApplication(formData) {
  const read = (key) => {
    const value = formData.get(key);
    return typeof value === 'string' ? value.trim() : '';
  };

  const name = read('name');
  const email = read('email');
  const phone = read('phone');
  const location = read('location');
  const role = applicationRoles[read('role')];
  const experience = experienceLevels[read('experience')];
  const linkedin = read('linkedin');
  const portfolio = read('portfolio');
  const availability = availabilityOptions[read('availability')];
  const coverLetter = read('coverLetter');
  const resume = formData.get('resume');
  const turnstileToken = read('cf-turnstile-response');

  if (
    !name ||
    name.length > 120 ||
    /[\r\n]/.test(name) ||
    !isValidEmail(email) ||
    phone.length > 40 ||
    !location ||
    location.length > 120 ||
    !role ||
    !experience ||
    !isValidWebUrl(linkedin) ||
    !isValidWebUrl(portfolio) ||
    !availability ||
    coverLetter.length > 5000 ||
    formData.get('accuracyConfirmed') !== 'on' ||
    !resume ||
    typeof resume.name !== 'string'
  ) {
    return { error: 'Please check the required application details and try again.' };
  }

  return {
    data: {
      name,
      email,
      phone,
      location,
      role,
      experience,
      linkedin,
      portfolio,
      availability,
      coverLetter,
      futureOpenings: formData.get('futureOpenings') === 'on',
      resume,
      turnstileToken
    }
  };
}
