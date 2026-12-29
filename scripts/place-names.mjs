// The name people use today, for places GeoNames lists under an old, official or local one (v22: "Palakkad" was only
// findable as "Palghat"). 'CC:the name in GeoNames, without accents' -> [the name to show, other names to find it by].
// The old name always still finds the place. Ids don't change, so games in progress don't either.
export const NAMES = {
  // Kerala
  'IN:Palghat': ['Palakkad'], 'IN:Cochin': ['Kochi', 'Ernakulam'], 'IN:Thiruvananthapuram': ['Thiruvananthapuram', 'Trivandrum'],
  'IN:Kozhikode': ['Kozhikode', 'Calicut'], 'IN:Kollam': ['Kollam', 'Quilon'], 'IN:Thrissur': ['Thrissur', 'Trichur'], 'IN:Alappuzha': ['Alappuzha', 'Alleppey'],
  'IN:Kannur': ['Kannur', 'Cannanore'], 'IN:Tellicherry': ['Thalassery'], 'IN:Badagara': ['Vadakara'], 'IN:Alwaye': ['Aluva'], 'IN:Shertallai': ['Cherthala'],
  'IN:Kizhake Chalakudi': ['Chalakudy'], 'IN:Vaikam': ['Vaikom'], 'IN:Changanacheri': ['Changanassery'], 'IN:Kannangad': ['Kanhangad'], 'IN:Mannarakkat': ['Mannarkkad'],
  'IN:Ottappalam': ['Ottapalam'], 'IN:Shoranur': ['Shornur'], 'IN:Tiruvalla': ['Thiruvalla'], 'IN:Pathanamthitta': ['Pathanamthitta'], 'IN:Kalpatta': ['Kalpetta'],
  'IN:Erattupetta': ['Erattupetta'], 'IN:Irinjalakuda': ['Irinjalakuda'], 'IN:Kotamangalam': ['Kothamangalam'], 'IN:Angamali': ['Angamaly'], 'IN:Nileshwar': ['Nileshwaram'],
  'IN:Mavelikara': ['Mavelikkara'], 'IN:Perumpavur': ['Perumbavoor'], 'IN:Kodungallur': ['Kodungallur', 'Cranganore'], 'IN:Beypore': ['Beypore'],
  // Tamil Nadu, Puducherry
  'IN:Tanjore': ['Thanjavur'], 'IN:Tiruchirappalli': ['Tiruchirappalli', 'Trichy', 'Tiruchi', 'Trichinopoly'], 'IN:Thoothukudi': ['Thoothukudi', 'Tuticorin'],
  'IN:Negapatam': ['Nagapattinam'], 'IN:Chingleput': ['Chengalpattu'], 'IN:Tiruppur': ['Tiruppur', 'Tirupur'], 'IN:Tirunelveli': ['Tirunelveli', 'Nellai', 'Tinnevelly'],
  'IN:Coimbatore': ['Coimbatore', 'Kovai'], 'IN:Ooty': ['Ooty', 'Udhagamandalam', 'Udagamandalam', 'Ootacamund'], 'IN:Kanniyakumari': ['Kanyakumari', 'Cape Comorin'],
  'IN:Teni': ['Theni'], 'IN:Thenkasi': ['Tenkasi'], 'IN:Rajapalaiyam': ['Rajapalayam'], 'IN:Udumalaippettai': ['Udumalaipettai', 'Udumalpet'], 'IN:Tharangambadi': ['Tharangambadi', 'Tranquebar'],
  'IN:Villupuram': ['Villupuram', 'Viluppuram'], 'IN:Kanchipuram': ['Kanchipuram', 'Kancheepuram', 'Conjeevaram'], 'IN:Puducherry': ['Puducherry', 'Pondicherry', 'Pondy'],
  'IN:Madurai': ['Madurai'], 'IN:Tiruvannamalai': ['Tiruvannamalai', 'Thiruvannamalai'], 'IN:Arantangi': ['Aranthangi'], 'IN:Kallakkurichchi': ['Kallakurichi'],
  // Karnataka
  'IN:Bengaluru': ['Bengaluru', 'Bangalore'], 'IN:Mysore': ['Mysuru'], 'IN:Mangalore': ['Mangaluru'], 'IN:Hubli': ['Hubballi'], 'IN:Belgaum': ['Belagavi'], 'IN:Gulbarga': ['Kalaburagi'],
  'IN:Bellary': ['Ballari'], 'IN:Shimoga': ['Shivamogga'], 'IN:Tumkur': ['Tumakuru'], 'IN:Bijapur': ['Vijayapura'], 'IN:Hospet': ['Hosapete'], 'IN:Chikmagalur': ['Chikkamagaluru'],
  'IN:Davangere': ['Davanagere'], 'IN:Closepet': ['Ramanagara'], 'IN:French Rocks': ['Pandavapura'], 'IN:Kankanhalli': ['Kanakapura'], 'IN:Coondapoor': ['Kundapura', 'Kundapur'],
  'IN:Chik Ballapur': ['Chikkaballapur'], 'IN:Dod Ballapur': ['Doddaballapur'], 'IN:Madikeri': ['Madikeri', 'Mercara', 'Coorg', 'Kodagu'], 'IN:Shrirangapattana': ['Srirangapatna'],
  'IN:Mudbidri': ['Moodabidri'], 'IN:Robertsonpet': ['KGF', 'Kolar Gold Fields'], 'IN:Virarajendrapet': ['Virajpet'], 'IN:Sakleshpur': ['Sakleshpur', 'Sakleshpura'],
  // Andhra Pradesh, Telangana
  'IN:Visakhapatnam': ['Visakhapatnam', 'Vizag'], 'IN:Cuddapah': ['Kadapa'], 'IN:Ellore': ['Eluru'], 'IN:Rajahmundry': ['Rajahmundry', 'Rajamahendravaram'], 'IN:Kukatpalli': ['Kukatpally'],
  'IN:Machilipatnam': ['Machilipatnam', 'Masulipatnam', 'Bandar'], 'IN:Bhimunipatnam': ['Bheemunipatnam', 'Bheemili'], 'IN:Mahbubnagar': ['Mahabubnagar'], 'IN:Srisailain': ['Srisailam'],
  'IN:Emmiganur': ['Yemmiganur'], 'IN:Elamanchili': ['Yelamanchili'], 'IN:Kottagudem': ['Kothagudem'], 'IN:Sangareddi': ['Sangareddy'], 'IN:Kamareddi': ['Kamareddy'], 'IN:Anantapur': ['Anantapur', 'Ananthapuramu'],
  // Maharashtra, Goa, Gujarat, Madhya Pradesh, Rajasthan
  'IN:Mumbai': ['Mumbai', 'Bombay'], 'IN:Pune': ['Pune', 'Poona'], 'IN:Nashik': ['Nashik', 'Nasik'], 'IN:Aurangabad': ['Aurangabad', 'Chhatrapati Sambhajinagar', 'Sambhajinagar'],
  'IN:Osmanabad': ['Osmanabad', 'Dharashiv'], 'IN:Ahmadnagar': ['Ahmednagar', 'Ahilyanagar'], 'IN:Dhulia': ['Dhule'], 'IN:Chanda': ['Chandrapur'], 'IN:Bhusaval': ['Bhusawal'],
  'IN:Pimpri': ['Pimpri-Chinchwad'], 'IN:Mapuca': ['Mapusa'], 'IN:Madgaon': ['Madgaon', 'Margao'], 'IN:Panaji': ['Panaji', 'Panjim'], 'IN:Curchorem': ['Curchorem'], 'IN:Savantvadi': ['Sawantwadi'],
  'IN:Dahanu': ['Dahanu'], 'IN:Vadodara': ['Vadodara', 'Baroda'], 'IN:Bharuch': ['Bharuch', 'Broach'], 'IN:Veraval': ['Veraval', 'Somnath'], 'IN:Disa': ['Deesa'], 'IN:Saugor': ['Sagar'],
  'IN:Hoshangabad': ['Hoshangabad', 'Narmadapuram'], 'IN:Murwara': ['Katni'], 'IN:Ganganagar': ['Sri Ganganagar'], 'IN:Chittaurgarh': ['Chittorgarh', 'Chittor'], 'IN:Dhaulpur': ['Dholpur'],
  'IN:Mhasvad': ['Mhaswad'], 'IN:Ambajogai': ['Ambajogai'], 'IN:Alibag': ['Alibaug'], 'IN:Lonavla': ['Lonavla', 'Lonavala'],
  // north and east
  'IN:Allahabad': ['Prayagraj'], 'IN:Varanasi': ['Varanasi', 'Banaras', 'Benares', 'Kashi'], 'IN:Kanpur': ['Kanpur', 'Cawnpore'], 'IN:Fyzabad': ['Faizabad'], 'IN:Ajodhya': ['Ayodhya'], 'IN:Kulu': ['Kullu'], 'IN:Karaikkudi': ['Karaikudi'], 'IN:Mughal Sarai': ['Mughalsarai', 'Pandit Deen Dayal Upadhyaya Nagar'],
  'IN:Gurgaon': ['Gurugram'], 'IN:Bahraigh': ['Bahraich'], 'IN:Shahjanpur': ['Shahjahanpur'], 'IN:Dehra Dun': ['Dehradun'], 'IN:Haridwar': ['Haridwar', 'Hardwar'], 'IN:Shimla': ['Shimla', 'Simla'],
  'IN:Bathinda': ['Bathinda', 'Bhatinda'], 'IN:Mohali': ['Mohali', 'SAS Nagar'], 'IN:Ferozepore': ['Firozpur'], 'IN:Thanesar': ['Kurukshetra', 'Thanesar'], 'IN:Dinapore': ['Danapur'],
  'IN:Monghyr': ['Munger'], 'IN:Arrah': ['Arrah', 'Ara'], 'IN:Chapra': ['Chapra', 'Chhapra'], 'IN:Mothihari': ['Motihari'], 'IN:Kolkata': ['Kolkata', 'Calcutta'], 'IN:Haora': ['Howrah'],
  'IN:Barddhaman': ['Bardhaman', 'Burdwan'], 'IN:Hugli': ['Hooghly', 'Chinsurah'], 'IN:Medinipur': ['Midnapore', 'Medinipur'], 'IN:Dam Dam': ['Dum Dum'], 'IN:Barakpur': ['Barrackpore'],
  'IN:Ingraj Bazar': ['Malda', 'English Bazar'], 'IN:Baharampur': ['Berhampore', 'Baharampur'], 'IN:Brahmapur': ['Berhampur', 'Brahmapur'], 'IN:Raurkela': ['Rourkela'],
  'IN:Bhubaneshwar': ['Bhubaneswar'], 'IN:Balasore': ['Balasore', 'Baleshwar'], 'IN:Bokaro': ['Bokaro'], 'IN:Darjiling': ['Darjeeling'], 'IN:Guwahati': ['Guwahati', 'Gauhati'], 'IN:Navadwip': ['Nabadwip'],
  'IN:Chandannagar': ['Chandannagar', 'Chandernagore'], 'IN:Cherrapunji': ['Cherrapunji', 'Sohra'], 'IN:Leh': ['Leh'], 'IN:Dharamsala': ['Dharamshala'],
  // the rest of the world: English names
  'ES:Sevilla': ['Seville'], 'ES:Donostia / San Sebastian': ['San Sebastian', 'Donostia'], 'ES:Gasteiz / Vitoria': ['Vitoria', 'Gasteiz'], 'ES:Palma': ['Palma', 'Palma de Mallorca', 'Mallorca', 'Majorca'],
  'DE:Koln': ['Cologne'], 'DE:Nurnberg': ['Nuremberg'], 'DE:Hannover': ['Hanover'], 'DE:Frankfurt am Main': ['Frankfurt'], 'CH:Geneve': ['Geneva'], 'CH:Luzern': ['Lucerne'],
  'BE:Antwerpen': ['Antwerp'], 'BE:Gent': ['Ghent'], 'BE:Brugge': ['Bruges'], 'SE:Goteborg': ['Gothenburg'], 'DK:Arhus': ['Aarhus'], 'IT:Siracusa': ['Syracuse', 'Siracusa'],
  'GR:Irakleion': ['Heraklion'], 'GR:Patra': ['Patras'], 'MA:Fes': ['Fez'], 'IQ:Al Basrah al Qadimah': ['Basra'], 'IQ:As Sulaymaniyah': ['Sulaymaniyah'], 'IR:Ahvaz': ['Ahvaz', 'Ahwaz'],
  'MM:Nay Pyi Taw': ['Naypyidaw'], 'MM:Yangon': ['Yangon', 'Rangoon'], 'VN:Ho Chi Minh City': ['Ho Chi Minh City', 'Saigon'], 'VN:Da Lat': ['Da Lat', 'Dalat'], 'BD:Chittagong': ['Chittagong', 'Chattogram'],
  'RU:Nizhniy Novgorod': ['Nizhny Novgorod'], 'RU:Rostov-na-Donu': ['Rostov-on-Don'], 'UA:Kyiv': ['Kyiv', 'Kiev'], 'UA:Uzhgorod': ['Uzhhorod'],
  'MX:Juarez': ['Ciudad Juarez'], 'MX:Tuxtla': ['Tuxtla Gutierrez'], 'PA:Panama': ['Panama City'], 'PE:Cusco': ['Cusco', 'Cuzco'], 'ZA:Nelspruit': ['Mbombela'], 'NP:Birganj': ['Birgunj'],
  'KR:Goyang-si': ['Goyang'], 'KR:Seongnam-si': ['Seongnam'], 'KR:Bucheon-si': ['Bucheon'], 'KR:Ansan-si': ['Ansan'], 'KR:Cheongju-si': ['Cheongju'], 'KR:Jeju City': ['Jeju'],
  'MY:Malacca': ['Malacca', 'Melaka'], 'MN:Ulan Bator': ['Ulaanbaatar'], 'CN:Beijing': ['Beijing', 'Peking'], 'CN:Guangzhou': ['Guangzhou', 'Canton'], 'TH:Bangkok': ['Bangkok'],
};
