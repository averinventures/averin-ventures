(function(){
  'use strict';

  const root='/averin-ventures';
  const base='https://averinventures.github.io/averin-ventures';
  const enquiry='https://docs.google.com/forms/d/e/1FAIpQLScf5ZAYPk2E4f8A8KJsEfj49w0QgO4C3xDHB5R4myZFgRv-BA/viewform?usp=sharing&ouid=109911211537245602667';
  const mr='https://docs.google.com/forms/d/e/1FAIpQLSf8Ll_r2WdKY028BRtuBh4IEoFJZsFIsYYird6R9HI-KCtcxw/viewform?usp=sharing&ouid=107064612864009176878';

  const verticals=[
    ['pharmaceuticals-healthcare','Pharmaceuticals & Healthcare'],
    ['trading-distribution','Trading & Distribution'],
    ['manpower-staffing','Manpower & Staffing'],
    ['energy-renewable-solutions','Energy & Renewable Solutions'],
    ['agriculture-food','Agriculture & Food'],
    ['construction-infrastructure','Construction & Infrastructure'],
    ['transport-logistics','Transport & Logistics'],
    ['hospitality-tourism','Hospitality & Tourism'],
    ['manufacturing-industrial','Manufacturing & Industrial Solutions'],
    ['it-digital-consultancy','IT, Digital & Consultancy Services']
  ];

  const pages=[
    ['About AVERIN','about.html'],
    ['Our Business','business/index.html'],
    ['Careers','careers.html'],
    ['Business Partnerships','partnerships.html'],
    ['Contact Us','contact.html'],
    ['Privacy Policy','privacy.html'],
    ['Terms & Conditions','terms.html']
  ];

  const href=page=>root+'/'+page;
  const pathname=window.location.pathname;

  let route=pathname;
  if(route===root || route===root+'/' || route===root+'/index.html'){
    route='/';
  }else if(route.startsWith(root+'/')){
    route=route.slice(root.length);
    if(route.endsWith('/index.html')) route=route.slice(0,-10);
    if(!route.startsWith('/')) route='/'+route;
  }

  const canonical=base+(route||'/');
  const description=document.querySelector('meta[name="description"]')?.content||document.title;

  function setMeta(selector,key,value){
    let node=document.head.querySelector(selector);
    if(!node){
      node=document.createElement('meta');
      const match=selector.match(/\[(name|property)="([^"]+)"\]/);
      if(match) node.setAttribute(match[1],match[2]);
      document.head.appendChild(node);
    }
    node.setAttribute(key,value);
  }

  let canonicalLink=document.head.querySelector('link[rel="canonical"]');
  if(!canonicalLink){
    canonicalLink=document.createElement('link');
    canonicalLink.rel='canonical';
    document.head.appendChild(canonicalLink);
  }
  canonicalLink.href=canonical;

  setMeta('meta[property="og:title"]','content',document.title);
  setMeta('meta[property="og:description"]','content',description);
  setMeta('meta[property="og:type"]','content','website');
  setMeta('meta[property="og:url"]','content',canonical);
  setMeta('meta[name="twitter:card"]','content','summary');

  if(!document.querySelector('meta[name="robots"]')){
    setMeta('meta[name="robots"]','content','index,follow');
  }

  const header=document.querySelector('[data-site-header]');
  if(header){
    header.innerHTML=
      '<a class="skip" href="#main">Skip to content</a>'+
      '<div class="wrap header-inner">'+
        '<a class="brand" href="'+root+'/" aria-label="AVERIN Ventures home">'+
          '<img src="'+root+'/logo.png" alt="AVERIN Ventures logo">'+
          '<span>AVERIN VENTURES<small>PRIVATE LIMITED</small></span>'+ 
        '</a>'+
        '<button class="menu-toggle" type="button" aria-expanded="false" aria-controls="primary-nav">Menu</button>'+
        '<nav class="nav-links" id="primary-nav" aria-label="Main navigation">'+
          '<a href="'+root+'/#home">Home</a>'+
          '<a href="'+href('about.html')+'">About</a>'+
          '<a href="'+href('business/index.html')+'">Our Business</a>'+
          '<a href="'+href('careers.html')+'">Careers</a>'+
          '<a href="'+href('contact.html')+'">Contact</a>'+
          '<a class="nav-cta" data-business-enquiry href="'+enquiry+'" target="_blank" rel="noopener noreferrer">Business Enquiry</a>'+
          '<a href="'+href('employee-portal.html')+'">Employee Login</a>'+
        '</nav>'+
      '</div>';

    const button=header.querySelector('.menu-toggle');
    const nav=header.querySelector('.nav-links');

    button.addEventListener('click',()=>{
      const open=button.getAttribute('aria-expanded')!=='true';
      button.setAttribute('aria-expanded',String(open));
      nav.classList.toggle('open',open);
      button.textContent=open?'Close':'Menu';
    });

    nav.addEventListener('click',event=>{
      if(event.target.closest('a')){
        nav.classList.remove('open');
        button.setAttribute('aria-expanded','false');
        button.textContent='Menu';
      }
    });
  }

  const footer=document.querySelector('[data-site-footer]');
  if(footer){
    footer.innerHTML=
      '<div class="wrap">'+
        '<div class="footer-grid">'+
          '<div>'+
            '<a class="brand" href="'+root+'/" style="color:white">'+
              '<img src="'+root+'/logo.png" alt="" aria-hidden="true">'+
              '<span>AVERIN VENTURES<small style="color:#cbd6e5">PRIVATE LIMITED</small></span>'+ 
            '</a>'+
            '<p>For You. For Society.</p>'+
            '<p>Diversified Multi-Business Corporate Group.</p>'+
          '</div>'+
          '<div><h2>Explore</h2>'+pages.map(page=>'<a href="'+href(page[1])+'">'+page[0]+'</a>').join('')+'</div>'+
          '<div><h2>Business Verticals</h2>'+verticals.map(vertical=>'<a href="'+href('business/'+vertical[0]+'.html')+'">'+vertical[1]+'</a>').join('')+'</div>'+
          '<div><h2>Access &amp; Contact</h2>'+
            '<a href="'+href('employee-portal.html')+'">Employee Portal</a>'+
            '<a data-mr-reporting href="'+mr+'">MR Reporting</a>'+
            '<a href="'+href('contact.html')+'">Contact Us</a>'+
            '<a data-business-enquiry href="'+enquiry+'" target="_blank" rel="noopener noreferrer">Business Enquiry</a>'+
            '<a href="mailto:averinventures@gmail.com">averinventures@gmail.com</a>'+
            '<a href="tel:+917398753008">+91 73987 53008</a>'+
            '<a href="https://wa.me/917398753008" target="_blank" rel="noopener noreferrer">WhatsApp</a>'+
          '</div>'+
        '</div>'+
        '<div class="footer-bottom">© 2026 AVERIN VENTURES PRIVATE LIMITED. For You. For Society.</div>'+
      '</div>';

    footer.querySelectorAll('[data-business-enquiry]').forEach(link=>{
      link.href=enquiry;
    });

    footer.querySelectorAll('[data-mr-reporting]').forEach(link=>{
      link.href=mr;
    });
  }

  header?.querySelectorAll('[data-business-enquiry]').forEach(link=>{
    link.href=enquiry;
  });

  if(!document.querySelector('.whatsapp-float')){
    const whatsapp=document.createElement('a');
    whatsapp.className='whatsapp-float';
    whatsapp.href='https://wa.me/917398753008';
    whatsapp.target='_blank';
    whatsapp.rel='noopener noreferrer';
    whatsapp.setAttribute('aria-label','Contact AVERIN on WhatsApp');
    whatsapp.textContent='☎';
    document.body.appendChild(whatsapp);
  }
})();
