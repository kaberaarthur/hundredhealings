/* Shared header & footer. Loaded synchronously right after <header id="site-header">
   so the navigation renders without a flash. Edit links/contact details here once. */
(function () {
  var SITE = {
    email: 'Careers@100HealingsTherapy.com',
    contactEmail: 'hello@100HealingsTherapy.com',
    phone: '(501) 555-0142',
  };
  window.SITE = SITE;

  var page = document.body.getAttribute('data-page');
  var links = [
    { id: 'home', href: '/', label: 'Home' },
    { id: 'services', href: '/services', label: 'Services' },
    { id: 'about', href: '/about', label: 'About Us' },
    { id: 'careers', href: '/careers', label: 'Careers' },
  ];

  var brand =
    '<a class="brand" href="/" aria-label="The Hundred Healings Therapy Group — home">' +
    '<img src="/img/logo-mark.svg" alt="" width="74" height="52">' +
    '<span class="brand-text"><span class="brand-name">The Hundred Healings</span>' +
    '<span class="brand-tag">Therapy Group</span></span></a>';

  var header = document.getElementById('site-header');
  if (header) {
    header.className = 'site-header';
    header.innerHTML =
      '<div class="container">' + brand +
      '<button class="nav-toggle" aria-expanded="false" aria-controls="main-nav" aria-label="Open menu">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>' +
      '<nav class="main-nav" id="main-nav" aria-label="Main"><ul>' +
      links.map(function (l) {
        return '<li><a href="' + l.href + '"' + (l.id === page ? ' aria-current="page"' : '') + '>' + l.label + '</a></li>';
      }).join('') +
      '<li><a class="btn btn-outline" href="/contact"' + (page === 'contact' ? ' aria-current="page"' : '') + '>Contact Us</a></li>' +
      '</ul></nav></div>';

    var toggle = header.querySelector('.nav-toggle');
    var nav = header.querySelector('.main-nav');
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var footer = document.getElementById('site-footer');
    if (!footer) return;
    footer.className = 'site-footer';
    footer.innerHTML =
      '<div class="container"><div class="footer-grid">' +
      '<div><div class="footer-brand"><img src="/img/logo-mark.svg" alt="" width="56" height="40">' +
      '<span class="brand-text"><span class="brand-name">The Hundred Healings</span><span class="brand-tag">Therapy Group</span></span></div>' +
      '<p>Compassionate, evidence-based telehealth therapy for individuals, couples and families across Arkansas.</p></div>' +
      '<div><h4>Explore</h4><ul>' +
      links.map(function (l) { return '<li><a href="' + l.href + '">' + l.label + '</a></li>'; }).join('') +
      '<li><a href="/contact">Contact Us</a></li></ul></div>' +
      '<div><h4>Services</h4><ul>' +
      '<li><a href="/services#individual">Individual Therapy</a></li>' +
      '<li><a href="/services#couples">Couples &amp; Family</a></li>' +
      '<li><a href="/services#substance">Substance Use</a></li>' +
      '<li><a href="/services#assessment">Psychological Assessment</a></li></ul></div>' +
      '<div><h4>Get in touch</h4><ul>' +
      '<li><a href="mailto:' + SITE.contactEmail + '">' + SITE.contactEmail + '</a></li>' +
      '<li><a href="mailto:' + SITE.email + '">' + SITE.email + '</a></li>' +
      '<li><a href="tel:' + SITE.phone.replace(/[^\d+]/g, '') + '">' + SITE.phone + '</a></li>' +
      '<li>Telehealth across Arkansas</li></ul></div>' +
      '</div><div class="footer-bottom">' +
      '<span>&copy; ' + new Date().getFullYear() + ' The Hundred Healings Therapy Group. All rights reserved.</span>' +
      '<span class="crisis">In crisis? Call or text <strong>988</strong> or dial <strong>911</strong>.</span>' +
      '</div></div>';
  });
})();
