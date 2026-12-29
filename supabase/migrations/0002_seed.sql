-- starting rates and rules
insert into settings (data) values ('{
  "machineRate": 25, "wasteRate": 0.1, "downPaymentRate": 0.5, "minMultiplier": 1.6,
  "quoteValidDays": 7, "packagingCost": 50,
  "filaments": {"PLA": 0.85, "PLA+": 0.9, "PLA Matte": 0.9, "PETG": 0.85, "Other": 1.2},
  "markups": {
    "Own product": {"normal": 2.5, "small": 3},
    "Custom print": {"normal": 1.8, "small": 1.8},
    "We design": {"normal": 2, "small": 2},
    "Prototype": {"normal": 2, "small": 2}
  },
  "split": [{"name": "Business", "rate": 0.3}, {"name": "Shawn", "rate": 0.35}, {"name": "Leander", "rate": 0.35}],
  "paymentDetails": ""
}');

-- starting products
-- a product without a price shows "Ask for a quote"
insert into products (slug, name, family, spec, price, price_from, price_unit, badge, sort) values
('clover-keychain','Clover keychain','cute','PLA · 4 cm · 3 colours',99,false,'','new drop',10),
('name-keychain','Name keychain','cute','Classic · bubble · mini',79,true,'','best seller',20),
('clicker','Clicker','cute','Pick your colour',79,true,'','',30),
('holder','Heart or star holder','cute','Heart · star',79,true,'','',40),
('spotify-frame','Spotify frame','frames','Any song · custom',149,false,'','',50),
('photo-frame','Photobooth and instax frame','frames','Photobooth · instax',null,false,'','',60),
('spotify-keychain','Spotify bar keychain','frames','Any song · custom',null,false,'','',70),
('keycap','Keycaps','desk','Custom colours',59,false,'keycap','',80),
('laptop-stand','Laptop stand','desk','Custom colours',null,false,'','',90),
('tissue-box','Customized tissue box','custom','Your design · your name',null,false,'','',100),
('nametag','Nametags and pins','custom','Made to your design',null,false,'','',110);
