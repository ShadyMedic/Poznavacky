var smallTablet = 672;
var currentNaturalCommonsHits = undefined;
var currentNaturalCommonsLoaded = 0;
const commonsLoadingBatchSize = 24;

$(function()
{
    $(".show-info-button").show();

    //přidání třídy disabled tlačítkům a inputům, které nelze zpočátku využít
    $(".add-pictures-url label, #url-input, #url-confirm-button, .add-pictures-preview .btn").addClass("disabled");

    //event listenery tlačítek
    $("#url-confirm-button").click(function(event) {pictureSelected(event)});
    //nastaven setTimeout s intervalem 0 na změnu pořadí volaných funkcí (tato se nyní správně volá později než funkce spravující custom select box ze souboru generic.js)
    $("#add-natural-select .custom-options .custom-option").click(function() {setTimeout(function() {naturalSelected()}), 0});
    $("#commons-button").click(function() {showCommonsGallery()});
    $("#commons-gallery-load-more-button").click(function() {showCommonsGallery()});
    $("#commons-gallery-confirm-button").click(function() {finalizeCommonsGallery()});
    $("#submit-picture-button").click(function(event) {submitPicture(event)});

    //event listenery kontrolující správné načtení obrázku po zadání url adresy
    //chyba při načítání obrázku
    $("#preview-img-hidden").on("error", function()
    {
        $("#preview-img").attr("src", "images/blank.gif");
        $("#submit-picture-button").addClass("disabled");
    });
    //obrázek načten úspěšně
    $("#preview-img-hidden").on("load", function()
    {
        $("#preview-img").attr("src", $("#preview-img-hidden").attr("src"));
        $("#submit-picture-button").removeClass("disabled");
        $("#submit-picture-button").focus(); //aby šlo odenterovat
    });
})

/**
 * Funkce nastavující název vybrané přírodniny
 */
function naturalSelected()
{
    let selectedNatural = "";

    //odstranění počtu obrázku dané přirodniny v závorce
    var arr = $("#add-natural-select .custom-options .selected").text();
    for (var i = arr.length - 1; arr[i] != '('; i--) {}
    for (var j = 0; j < i - 1; j++) {selectedNatural += arr[j];}
    
    selectedNatural = selectedNatural.trim();

    $("#commons-button").attr("data-natural", selectedNatural);
    $("#duck-link").attr("href", "https://duckduckgo.com/?q=" + selectedNatural + "&iax=images&ia=images");
    $("#google-link").attr("href", "https://www.google.com/search?q=" + selectedNatural + "&tbm=isch");
    $("#natural-name-hidden").val(selectedNatural);

    $(".add-pictures-url label, #url-input, #url-confirm-button, #commons-button, #duck-link, #google-link").removeClass("disabled");
}

/**
 * Funkce načítající a zobrazující galerii obrázků pro zvolenou přírodninu z Wikimedia Commons
 */
async function showCommonsGallery() {
    $("#commons-gallery-wrapper").show();

    //Získej seznam commons pageIDs pro danou přírodninu
    const {query} = await $.ajax({
        url: 'https://commons.wikimedia.org/w/api.php',
        data: {
            action: 'query',
            format: 'json',
            list: 'search',
            formatversion: '2',
            srsearch: $("#commons-button").attr('data-natural'),
            srnamespace: '6',
            srlimit: commonsLoadingBatchSize,
            sroffset: currentNaturalCommonsLoaded,
            srinfo: 'totalhits',
            srprop: '',
            srenablerewrites: '1',

            origin: '*' // Kvůli CORS, viz https://www.mediawiki.org/wiki/Manual:CORS
        },
        dataType: 'json',
        success: async function (data) {
            currentNaturalCommonsHits = data.query.searchinfo.totalhits;
            currentNaturalCommonsLoaded += data.query.search.length;
            const pageIds = data.query.search.map(hit => hit.pageid).join('|');
            //Získej odkazy na obrázky, jejich stránky, autory a licence
            const {query} = await $.ajax({
                url: 'https://commons.wikimedia.org/w/api.php',
                data: {
                    action: 'query',
                    format: 'json',
                    prop: 'imageinfo',
                    pageids: pageIds,
                    formatversion: '2',
                    iiprop: 'extmetadata|url',

                    origin: '*' // Kvůli CORS, viz https://www.mediawiki.org/wiki/Manual:CORS
                },
                dataType: 'json',
                success: function (data) {
                    data.query.pages.forEach(page => {
                        let imageUrl = undefined;
                        let infoUrl = undefined;
                        let artist = undefined;
                        let licenseName = undefined;
                        let licenseLink = undefined;

                        imageUrl = page.imageinfo[0].url
                            .replace('upload.wikimedia.org', 'thumb.wikimedia.org')
                            .replace('/wikipedia/commons/', '/wikipedia/commons/thumb/')
                            .replace(/\/([^/]*)\?.*$/, "/$1/500px-$1?");
                        infoUrl = page.imageinfo[0].descriptionurl;
                        if (page.imageinfo[0].extmetadata.Artist !== undefined) {
                            artist = page.imageinfo[0].extmetadata.Artist.value;
                        }
                        if (page.imageinfo[0].extmetadata.LicenseShortName !== undefined) {
                            licenseName = page.imageinfo[0].extmetadata.LicenseShortName.value;
                        }
                        if (page.imageinfo[0].extmetadata.LicenseUrl !== undefined) {
                            licenseLink = page.imageinfo[0].extmetadata.LicenseUrl.value;
                        } else if (licenseName === "Public domain") {
                            licenseLink = 'https://creativecommons.org/publicdomain/mark/1.0/';
                        }

                        $("#commons-gallery").append(
                            $("#commons-thumbnail-template").html()
                                .replace('{{{THUMB}}}', imageUrl.replace('/500px-', '/250px-'))
                                .replace('{{{IMAGE}}}', imageUrl)
                                .replace('{{{INFO}}}', infoUrl)
                                .replace('{{{AUTHOR}}}', encodeURIComponent(artist))
                                .replace('{{{LICENSE}}}', licenseName)
                                .replace('{{{LICENSELINK}}}', licenseLink)
                        );
                        $(".commons-thumbnail:last").click(function(event) {toggleCommonsImageSelection(event)});
                    });
                }
            });
        }
    });
}

function toggleCommonsImageSelection(event)
{
    $(event.target).find(".commons-thumbnail-overlay").toggle();
    $(event.target).toggleClass("selected");
    $("#commons-gallery-selected-count").text($(".commons-thumbnail.selected").length);
}

function finalizeCommonsGallery()
{
    //TODO získej pole vybraných obrázků z galerie
    //TODO pošli data o všech obrázcích (URL adresy obrázků, URL adresy stránek souborů, autory, jména licencí a odkazy na ně) na backend
    //TODO zobraz nějakou zprávu o (ne)úspěchu akcí na backendu
    //TODO zvyš počet obrázků u přírodniny v select boxu
    $("#commons-gallery-wrapper").hide();
    $("#commons-gallery-selected-count").text("0");
    $("#commons-gallery").html("");
}

/**
 * Funkce nastavující adresu pro skrytý náhled obrázku
 * @param {event} event 
 */
function pictureSelected(event)
{
    event.preventDefault();

    //nahraď https na začátku http (funguje častěji)
    let url = $("#url-input").val();
    let re = /^https:\/\//;
    url = url.replace(re, "http://")

    $("#preview-img-hidden").attr("src", url);
    $("#preview-img").attr("src", "images/loading.svg");
    $("#submit-picture-button").addClass("disabled");

    //kontrola správného načtení pomocí event listenerů v hlavní funkci
}

/**
 * Funkce odesílající požadavek na uložení obrázku
 * @param {event} event 
 */
function submitPicture(event)
{
    event.preventDefault();

    let url = document.location.href;
    if (url[url.length - 1] === '/'){ url = url.substr(0, url.length - 1); } //odstranění trailing slashe
    url = url.substr(0, url.lastIndexOf("/")); //odstranění názvu posledního kontroleru
    url += "/submit-picture"
    let naturalId = $("#add-natural-select .custom-options .selected").attr("data-option-value");

    $.post(url,
        {
            naturalId: naturalId,
            url: $("#url-input").val()
        },
        function (response, status)
        {
            ajaxCallback(response, status,
                function (messageType, message, data)
                {
                    if (messageType === "success")
                    {
                        newMessage(message, "success");

                        //Reset HTML
                        $("#url-input").val("");
                        $("#preview-img").attr("src", "images/blank.gif");
                        $("#submit-picture-button").addClass("disabled");
                        
                        //Zvyš počet obrázků u přírodniny v select boxu
                        let optionText = $(".custom-select-main>span").text().trim();
                        let countPosition = optionText.search(/\(\d+\)$/) + 1;
                        let count = optionText.substring(countPosition, optionText.length - 1);
                        optionText = optionText.replace(/\(\d+\)$/, '(' + (++count) + ')');
                        $(".custom-select-main span").text(optionText);
                        $(".custom-options>.custom-option.selected").text(optionText);
                    }
                    else if (messageType === "error")
                    {
                        newMessage(message, "error");
                    }
                }
            );
        },
        "json"
    );
}
