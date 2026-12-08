/**
 * FAQ copy. Answers may contain simple <a> links; tags are stripped for FAQPage schema.
 * The entry-fee answer is intentionally non-committal: confirm the policy and update it.
 */
import { formatRange, formatTime, type Lang } from "../i18n";
import { nextEdition, lastEdition } from "./editions";

/** "When is the next one?" stays true by itself: it reads the edition data at build time. */
const n = nextEdition;
const nextHi = n
  ? `अगला किताब उत्सव ${n.city.hi} में ${formatRange(n, "hi")}${n.start ? " तक" : " में"}${n.venue ? ` ${n.venue.hi} में` : ""} होगा।${n.start ? "" : " तारीख़ों और स्थान की घोषणा जल्द होगी।"}${n.startTime && n.endTime ? ` समय: रोज़ ${formatTime(n.startTime, "hi")} से ${formatTime(n.endTime, "hi")} तक।` : ""} <a href=\"/visit/\">पहुँचने की जानकारी</a> देखें।`
  : `हाल का किताब उत्सव ${lastEdition.city.hi} में ${formatRange(lastEdition, "hi")} तक हुआ। अगले शहर और तारीख़ों की घोषणा जल्द होगी; सबसे पहले जानने के लिए Instagram पर <a href=\"https://www.instagram.com/kitab.utsav/\" target=\"_blank\" rel=\"noopener\">@kitab.utsav</a> से जुड़ें।`;
const nextEn = n
  ? `The next Kitab Utsav is in ${n.city.en}, ${formatRange(n, "en")}${n.venue ? `, at ${n.venue.en}` : ""}.${n.start ? "" : " Exact dates and venue will be announced soon."}${n.startTime && n.endTime ? ` Open daily from ${formatTime(n.startTime, "en")} to ${formatTime(n.endTime, "en")}.` : ""} See <a href=\"/en/visit/\">how to get there</a>.`
  : `The most recent Kitab Utsav was in ${lastEdition.city.en}, ${formatRange(lastEdition, "en")}. The next city and dates will be announced soon; follow <a href=\"https://www.instagram.com/kitab.utsav/\" target=\"_blank\" rel=\"noopener\">@kitab.utsav</a> to hear first.`;
const progHi = n
  ? `${n.city.hi} संस्करण का दिन-वार कार्यक्रम घोषित होते ही <a href=\"/programme/\">कार्यक्रम</a> पेज पर जोड़ा जाएगा। ताज़ा घोषणाएँ @kitab.utsav और @rajkamalbooks पर भी आती हैं।`
  : `अगले किताब उत्सव का दिन-वार कार्यक्रम घोषणा के साथ <a href=\"/programme/\">कार्यक्रम</a> पेज पर आएगा। ताज़ा घोषणाएँ @kitab.utsav और @rajkamalbooks पर भी आती हैं।`;
const progEn = n
  ? `The day-wise ${n.city.en} programme will be added to the <a href=\"/en/programme/\">programme</a> page as soon as it is announced. Updates also appear on @kitab.utsav and @rajkamalbooks.`
  : `The next Kitab Utsav's day-wise programme will appear on the <a href=\"/en/programme/\">programme</a> page once announced. Updates also appear on @kitab.utsav and @rajkamalbooks.`;

export const faq: Record<Lang, { q: string; a: string }[]> = {
  hi: [
    {
      q: "किताब उत्सव क्या है?",
      a: "किताब उत्सव किताबों, पाठकों और लेखकों के संवाद का आयोजन है, जिसे राजकमल प्रकाशन शहर-शहर ले जाता है। हर संस्करण में आम तौर पर पाँच दिन तक लेखकों और पाठकों के बीच बातचीत, रचना-पाठ, चर्चाएँ, नई किताबों के लोकार्पण, सांस्कृतिक प्रस्तुतियाँ और राजकमल प्रकाशन की किताबों की प्रदर्शनी होती है।",
    },
    {
      q: "अगला किताब उत्सव कब और कहाँ है?",
      a: nextHi,
    },
    {
      q: "किताब उत्सव किन शहरों में हो चुका है?",
      a: "पाँच वर्षों में किताब उत्सव सात राज्यों के ग्यारह शहरों में सोलह बार आयोजित हो चुका है। इसकी शुरुआत भोपाल से हुई, राजकमल प्रकाशन के 75वें वर्ष में। इसके बाद यह बनारस, पटना, चंडीगढ़, लखनऊ, बरेली, मुम्बई और इन्दौर जैसे शहरों में पहुँचा, और भोपाल व पटना में कई बार लौटा। <a href=\"/editions/\">सभी संस्करण</a> देखें।",
    },
    {
      q: "क्या किताब उत्सव में किताबें मिलेंगी?",
      a: "हाँ। हर किताब उत्सव में राजकमल, राधाकृष्ण, लोकभारती और राजकमल उर्दू की नई-पुरानी किताबों की प्रदर्शनी लगती है। भोपाल 2025 में 5000 से अधिक किताबें प्रदर्शित हुई थीं। किताबें ऑनलाइन <a href=\"https://www.rajkamalprakashan.com\" target=\"_blank\" rel=\"noopener\">rajkamalprakashan.com</a> पर भी उपलब्ध हैं।",
    },
    {
      q: "प्रवेश कैसे होगा?",
      a: "प्रवेश और पंजीकरण से जुड़ी ताज़ा जानकारी के लिए इंस्टाग्राम पर <a href=\"https://www.instagram.com/kitab.utsav/\" target=\"_blank\" rel=\"noopener\">@kitab.utsav</a> देखें या 011 4263 8228 पर संपर्क करें।",
    },
    {
      q: "पूरा कार्यक्रम कहाँ मिलेगा?",
      a: progHi,
    },
    {
      q: "अपने शहर में किताब उत्सव कैसे बुलाएँ?",
      a: "अपने शहर, संस्था या सभागार का प्रस्ताव <a href=\"mailto:info@rajkamalprakashan.com?subject=Kitab%20Utsav\">info@rajkamalprakashan.com</a> पर भेजें।",
    },
  ],
  en: [
    {
      q: "What is Kitab Utsav?",
      a: "Kitab Utsav is a festival of conversation between books, readers and writers, taken from city to city by Rajkamal Prakashan. Each edition usually runs for five days with writer and reader conversations, readings, panel discussions, book launches, cultural performances and an exhibition of books from Rajkamal Prakashan.",
    },
    {
      q: "When and where is the next Kitab Utsav?",
      a: nextEn,
    },
    {
      q: "Which cities has Kitab Utsav visited?",
      a: "In five years Kitab Utsav has held sixteen editions in eleven cities across seven states. It began in Bhopal in Rajkamal Prakashan's 75th year. It has since travelled to cities such as Banaras, Patna, Chandigarh, Lucknow, Bareilly, Mumbai and Indore, returning to Bhopal and Patna more than once. See <a href=\"/en/editions/\">all editions</a>.",
    },
    {
      q: "Can I buy books at Kitab Utsav?",
      a: "Yes. Every Kitab Utsav has an exhibition of new and classic books from Rajkamal, Radhakrishna, Lokbharti and Rajkamal Urdu. Bhopal 2025 displayed more than 5,000 books. Books are also available online at <a href=\"https://www.rajkamalprakashan.com\" target=\"_blank\" rel=\"noopener\">rajkamalprakashan.com</a>.",
    },
    {
      q: "How do I get in?",
      a: "For the latest on entry and registration, follow <a href=\"https://www.instagram.com/kitab.utsav/\" target=\"_blank\" rel=\"noopener\">@kitab.utsav</a> on Instagram or call 011 4263 8228.",
    },
    {
      q: "Where can I find the full programme?",
      a: progEn,
    },
    {
      q: "How can I bring Kitab Utsav to my city?",
      a: "Send a proposal with your city, institution or venue to <a href=\"mailto:info@rajkamalprakashan.com?subject=Kitab%20Utsav\">info@rajkamalprakashan.com</a>.",
    },
  ],
};
